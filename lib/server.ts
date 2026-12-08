import {
  categories,
  circles,
  examplePosts,
  exampleProfiles,
  type Post,
  type Profile,
} from "./seed.ts";

type Env = { DB: D1Database; BUCKET: R2Bucket };
type Row = Record<string, any>;
class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
const fail = (status: number, message: string): never => {
  throw new HttpError(status, message);
};
const json = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
const now = () => new Date().toISOString();
const id = () => crypto.randomUUID();
const profile = (r: Row): Profile => ({
  id: r.id,
  name: r.name,
  handle: r.handle,
  bio: r.bio,
  avatar: r.avatar,
  color: r.color,
});
const all = async (db: D1Database, sql: string, ...args: any[]) =>
  (
    await db
      .prepare(sql)
      .bind(...args)
      .all<Row>()
  ).results;
const first = async (db: D1Database, sql: string, ...args: any[]) =>
  db
    .prepare(sql)
    .bind(...args)
    .first<Row>();
const run = async (db: D1Database, sql: string, ...args: any[]) =>
  db
    .prepare(sql)
    .bind(...args)
    .run();
const string = (
  value: unknown,
  max: number,
  label: string,
  required = false,
) => {
  if (value === undefined || value === null) {
    if (required) fail(400, `${label} is required.`);
    return "";
  }
  if (typeof value !== "string") fail(400, `${label} must be text.`);
  const s = (value as string).trim();
  if (s.length > max) fail(400, `${label} must be ${max} characters or fewer.`);
  if (required && !s) fail(400, `${label} is required.`);
  return s;
};
async function bytes(req: Request, max: number) {
  const size = Number(req.headers.get("content-length") || 0);
  if (size > max) fail(413, "That file or request is too large.");
  if (!req.body) return new Uint8Array();
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      total += value.length;
      if (total > max) {
        await reader.cancel();
        fail(413, "That file or request is too large.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const result = new Uint8Array(total);
  let pos = 0;
  for (const chunk of chunks) {
    result.set(chunk, pos);
    pos += chunk.length;
  }
  return result;
}
async function body(req: Request): Promise<Row> {
  if (!req.headers.get("content-type")?.includes("application/json"))
    fail(415, "Use application/json.");
  try {
    const parsed = JSON.parse(
      new TextDecoder().decode(await bytes(req, 25000)),
    );
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
      fail(400, "Expected a JSON object.");
    return parsed;
  } catch (e) {
    if (e instanceof HttpError) throw e;
    return fail(400, "The request is not valid JSON.");
  }
}
async function rate(db: D1Database, user: string, kind: string, limit: number) {
  const window = Math.floor(Date.now() / 60000);
  const key = `${user}:${kind}:${window}`;
  const row = await first(
    db,
    "INSERT INTO rate_limits(key,count,expires_at) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1 RETURNING count",
    key,
    window + 2,
  );
  if (Number(row?.count) > limit)
    fail(429, "You are moving quickly. Please wait a minute and try again.");
  // Bounded periodic cleanup; old rate-limit keys have no security value.
  if (Math.random() < 0.02)
    await run(
      db,
      "DELETE FROM rate_limits WHERE key IN (SELECT key FROM rate_limits WHERE expires_at < ? LIMIT 200)",
      window,
    );
}
async function identity(req: Request, db: D1Database): Promise<Profile | null> {
  const uid = req.headers.get("oai-authenticated-user-id");
  if (!uid) return null;
  if (uid.length > 256) fail(401, "Please sign in again.");
  let row = await first(db, "SELECT * FROM profiles WHERE id=?", uid);
  if (!row) {
    const suffix = Array.from(
      new Uint8Array(
        await crypto.subtle.digest("SHA-256", new TextEncoder().encode(uid)),
      ),
    )
      .slice(0, 7)
      .map((n) => n.toString(16).padStart(2, "0"))
      .join("");
    // Never publish an email address or a real-name claim by default.
    await run(
      db,
      "INSERT OR IGNORE INTO profiles(id,name,handle,bio,avatar,color,created_at) VALUES (?,? ,?,'','','#C7B6EE',?)",
      uid,
      "New neighbor",
      `neighbor_${suffix}`,
      now(),
    );
    row = await first(db, "SELECT * FROM profiles WHERE id=?", uid);
  }
  return profile(row!);
}
function required(me: Profile | null): Profile {
  if (!me) fail(401, "Sign in to join the conversation.");
  return me!;
}
async function blocked(db: D1Database, a: string, b: string) {
  return !!(await first(
    db,
    "SELECT 1 FROM blocks WHERE (user_id=? AND target_id=?) OR (user_id=? AND target_id=?)",
    a,
    b,
    b,
    a,
  ));
}
async function getProfile(db: D1Database, uid: string) {
  const example = exampleProfiles.find((p) => p.id === uid);
  if (example) return example;
  const row = await first(db, "SELECT * FROM profiles WHERE id=?", uid);
  if (!row) fail(404, "This profile is no longer available.");
  return profile(row!);
}
async function hydrate(
  db: D1Database,
  posts: Post[],
  me: Profile | null,
): Promise<Post[]> {
  if (!posts.length) return [];
  const ids = posts.map((p) => p.id);
  const placeholders = ids.map(() => "?").join(",");
  const [likes, comments, saves, followed, blockedUsers, reports] =
    await Promise.all([
      all(
        db,
        `SELECT post_id,COUNT(*) AS n,MAX(CASE WHEN user_id=? THEN 1 ELSE 0 END) AS active FROM likes WHERE post_id IN (${placeholders}) GROUP BY post_id`,
        me?.id || "",
        ...ids,
      ),
      all(
        db,
        `SELECT post_id,COUNT(*) AS n FROM comments WHERE post_id IN (${placeholders}) GROUP BY post_id`,
        ...ids,
      ),
      me
        ? all(
            db,
            `SELECT post_id FROM saves WHERE user_id=? AND post_id IN (${placeholders})`,
            me.id,
            ...ids,
          )
        : [],
      me ? all(db, "SELECT target_id FROM follows WHERE user_id=?", me.id) : [],
      me
        ? all(
            db,
            "SELECT user_id,target_id FROM blocks WHERE user_id=? OR target_id=?",
            me.id,
            me.id,
          )
        : [],
      me ? all(db, "SELECT post_id FROM reports WHERE user_id=?", me.id) : [],
    ]);
  const hidden = new Set(
    blockedUsers
      .flatMap((r) => [r.user_id, r.target_id])
      .filter((v) => v !== me?.id),
  );
  const reportIds = new Set(reports.map((r) => r.post_id));
  return posts
    .filter((p) => !hidden.has(p.author.id) && !reportIds.has(p.id))
    .map((p) => ({
      ...p,
      author: {
        ...p.author,
        following: followed.some((r) => r.target_id === p.author.id),
      },
      likes: Number(likes.find((r) => r.post_id === p.id)?.n || 0),
      comments: Number(comments.find((r) => r.post_id === p.id)?.n || 0),
      liked: !!likes.find((r) => r.post_id === p.id)?.active,
      saved: saves.some((r) => r.post_id === p.id),
    }));
}
function postFromRow(r: Row): Post {
  return {
    id: r.id,
    author: {
      id: r.author_id,
      name: r.name,
      handle: r.handle,
      bio: r.bio,
      avatar: r.avatar,
      color: r.color,
    },
    type: r.type,
    title: r.title,
    body: r.body,
    image: r.image,
    category: r.category,
    location: r.location,
    circleId: r.circle_id,
    createdAt: r.created_at,
    likes: 0,
    comments: 0,
    liked: false,
    saved: false,
  };
}
const postSql =
  "SELECT p.*,u.name,u.handle,u.bio,u.avatar,u.color FROM posts p JOIN profiles u ON u.id=p.author_id";
async function getPost(db: D1Database, pid: string, me: Profile | null) {
  let p = examplePosts.find((p) => p.id === pid);
  if (!p) {
    const row = await first(db, `${postSql} WHERE p.id=?`, pid);
    if (row) p = postFromRow(row);
  }
  if (!p) fail(404, "This post is no longer available.");
  if (me && (await blocked(db, me.id, p!.author.id)))
    fail(404, "This post is not available.");
  return p!;
}
async function toggle(
  db: D1Database,
  table: "likes" | "saves" | "follows" | "memberships" | "blocks",
  field: "post_id" | "target_id" | "circle_id",
  uid: string,
  target: string,
) {
  const exists = await first(
    db,
    `SELECT 1 FROM ${table} WHERE user_id=? AND ${field}=?`,
    uid,
    target,
  );
  if (exists)
    await run(
      db,
      `DELETE FROM ${table} WHERE user_id=? AND ${field}=?`,
      uid,
      target,
    );
  else
    await run(
      db,
      `INSERT OR IGNORE INTO ${table}(user_id,${field}) VALUES (?,?)`,
      uid,
      target,
    );
  return !exists;
}
async function conversation(db: D1Database, cid: string, uid: string) {
  const row = await first(
    db,
    "SELECT * FROM conversations WHERE id=? AND (user_a=? OR user_b=?)",
    cid,
    uid,
    uid,
  );
  if (!row) fail(404, "Conversation not found.");
  const peerId = row!.user_a === uid ? row!.user_b : row!.user_a;
  if (await blocked(db, uid, peerId))
    fail(
      403,
      "This conversation is unavailable because one participant has blocked the other.",
    );
  return { row: row!, peer: await getProfile(db, peerId) };
}
async function validImage(db: D1Database, image: string, uid: string) {
  if (!image) return "";
  if (/^\/api\/media\/[a-f0-9-]{36}$/.test(image)) {
    const exists = await first(
      db,
      "SELECT 1 FROM uploads WHERE id=? AND user_id=?",
      image.split("/").pop(),
      uid,
    );
    if (!exists) fail(400, "Use a photo you uploaded.");
    return image;
  }
  try {
    const u = new URL(image);
    if (
      u.protocol === "https:" &&
      u.hostname === "images.unsplash.com" &&
      !u.username &&
      !u.password
    )
      return u.toString();
  } catch {}
  return fail(
    400,
    "Upload a photo, or use an https://images.unsplash.com image URL.",
  );
}

export async function handler(req: Request, env: Env): Promise<Response> {
  try {
    if (!env.DB)
      fail(503, "Common is getting ready. Please try again shortly.");
    const url = new URL(req.url);
    const parts = url.pathname
      .replace(/^\/api\/?/, "")
      .split("/")
      .filter(Boolean);
    const [resource, key, action] = parts;
    const method = req.method;
    const writing = !["GET", "HEAD", "OPTIONS"].includes(method);
    if (writing) {
      const origin = req.headers.get("origin");
      if (!origin || origin !== url.origin)
        fail(403, "This request must come from Common.");
      if (req.headers.get("sec-fetch-site") === "cross-site")
        fail(403, "Cross-site requests are not allowed.");
    }
    if (resource === "media" && method === "GET") {
      if (!key || !/^[a-f0-9-]{36}$/.test(key)) fail(404, "Photo not found.");
      const obj = await env.BUCKET.get(key);
      if (!obj) fail(404, "Photo not found.");
      return new Response(obj!.body as BodyInit, {
        headers: {
          "Content-Type":
            obj!.httpMetadata?.contentType || "application/octet-stream",
          "Cache-Control": "public,max-age=86400",
          "X-Content-Type-Options": "nosniff",
          "Content-Security-Policy": "default-src 'none'; sandbox",
        },
      });
    }
    const me = await identity(req, env.DB);
    const db = env.DB;
    if (writing) {
      required(me);
      await rate(db, me!.id, "write", 60);
    }
    if (resource === "media" && key && method === "DELETE") {
      if (!/^[a-f0-9-]{36}$/.test(key)) fail(404, "Photo not found.");
      const upload = await first(
        db,
        "SELECT 1 FROM uploads WHERE id=? AND user_id=?",
        key,
        me!.id,
      );
      if (!upload) fail(404, "Photo not found.");
      if (
        await first(
          db,
          "SELECT 1 FROM posts WHERE image=? LIMIT 1",
          `/api/media/${key}`,
        )
      )
        fail(
          409,
          "This photo is used in a published post. Delete that post first.",
        );
      await env.BUCKET.delete(key);
      await run(
        db,
        "DELETE FROM uploads WHERE id=? AND user_id=?",
        key,
        me!.id,
      );
      return json({ ok: true });
    }
    if (resource === "bootstrap" && method === "GET") {
      const [members, joins, followed, people, counts] = await Promise.all([
        all(
          db,
          "SELECT circle_id,COUNT(*) AS n FROM memberships GROUP BY circle_id",
        ),
        me
          ? all(db, "SELECT circle_id FROM memberships WHERE user_id=?", me.id)
          : [],
        me
          ? all(db, "SELECT target_id FROM follows WHERE user_id=?", me.id)
          : [],
        all(
          db,
          `SELECT * FROM profiles WHERE id!=? AND id NOT IN (SELECT target_id FROM blocks WHERE user_id=?) AND id NOT IN (SELECT user_id FROM blocks WHERE target_id=?) ORDER BY created_at DESC LIMIT 40`,
          me?.id || "",
          me?.id || "",
          me?.id || "",
        ),
        first(
          db,
          "SELECT (SELECT COUNT(*) FROM posts) AS posts,(SELECT COUNT(*) FROM profiles) AS members",
        ),
      ]);
      return json({
        ok: true,
        me,
        categories,
        circles: circles.map((c) => ({
          ...c,
          members: Number(members.find((r) => r.circle_id === c.id)?.n || 0),
          joined: joins.some((r) => r.circle_id === c.id),
        })),
        profiles: people.map((r) => ({
          ...profile(r),
          following: followed.some((f) => f.target_id === r.id),
        })),
        stats: {
          posts: Number(counts?.posts || 0),
          members: Number(counts?.members || 0),
        },
      });
    }
    if (resource === "profile" && method === "PUT") {
      const data = await body(req);
      const name = string(data.name, 50, "Display name", true);
      const handle = string(data.handle, 24, "Handle", true).toLowerCase();
      const bio = string(data.bio, 240, "Bio");
      if (!/^[a-z0-9][a-z0-9_.]{2,23}$/.test(handle))
        fail(
          400,
          "Handle must be 3–24 lowercase letters, numbers, dots, or underscores.",
        );
      if (exampleProfiles.some((p) => p.handle === handle))
        fail(409, "That handle is already in use.");
      const existing = await first(
        db,
        "SELECT id FROM profiles WHERE handle=? AND id!=?",
        handle,
        me!.id,
      );
      if (existing) fail(409, "That handle is already in use.");
      try {
        await run(
          db,
          "UPDATE profiles SET name=?,handle=?,bio=? WHERE id=?",
          name,
          handle,
          bio,
          me!.id,
        );
      } catch (e) {
        if (String(e).includes("UNIQUE"))
          fail(409, "That handle is already in use.");
        throw e;
      }
      return json({ ok: true, me: { ...me, name, handle, bio } });
    }
    if (resource === "posts" && !key && method === "GET") {
      const feed = url.searchParams.get("feed") || "discover";
      const q = (url.searchParams.get("q") || "").slice(0, 150).toLowerCase();
      const category = url.searchParams.get("category") || "";
      const circle = url.searchParams.get("circle") || "";
      const author = url.searchParams.get("author") || "";
      if (["saved", "following"].includes(feed)) required(me);
      const where: string[] = [];
      const args: any[] = [];
      if (feed === "pulse") where.push("p.type='thought'");
      if (feed === "saved") {
        where.push("p.id IN (SELECT post_id FROM saves WHERE user_id=?)");
        args.push(me!.id);
      }
      if (feed === "following") {
        where.push(
          "p.author_id IN (SELECT target_id FROM follows WHERE user_id=?)",
        );
        args.push(me!.id);
      }
      if (category && category.toLowerCase() !== "all") {
        where.push("LOWER(p.category)=?");
        args.push(category.toLowerCase());
      }
      if (circle) {
        where.push("p.circle_id=?");
        args.push(circle);
      }
      if (author) {
        where.push("p.author_id=?");
        args.push(author);
      }
      if (q) {
        where.push(
          "INSTR(LOWER(p.title || ' ' || p.body || ' ' || p.category || ' ' || p.location || ' ' || u.name || ' ' || u.handle),?)>0",
        );
        args.push(q);
      }
      if (me) {
        where.push(
          "p.author_id NOT IN (SELECT target_id FROM blocks WHERE user_id=?)",
          "p.author_id NOT IN (SELECT user_id FROM blocks WHERE target_id=?)",
          "p.id NOT IN (SELECT post_id FROM reports WHERE user_id=?)",
        );
        args.push(me.id, me.id, me.id);
      }
      const cursor = Number(url.searchParams.get("cursor") || 0);
      if (!Number.isInteger(cursor) || cursor < 0 || cursor > 10000)
        fail(400, "Invalid page cursor.");
      const rows = await all(
        db,
        `${postSql}${where.length ? " WHERE " + where.join(" AND ") : ""} ORDER BY p.created_at DESC,p.id DESC LIMIT 81 OFFSET ?`,
        ...args,
        cursor,
      );
      const hasMore = rows.length > 80;
      let posts = [
        ...rows.slice(0, 80).map(postFromRow),
        ...(cursor === 0 ? examplePosts : []),
      ];
      posts = await hydrate(db, posts, me);
      if (feed === "pulse") posts = posts.filter((p) => p.type === "thought");
      if (feed === "saved") posts = posts.filter((p) => p.saved);
      if (feed === "following") posts = posts.filter((p) => p.author.following);
      if (category && category.toLowerCase() !== "all")
        posts = posts.filter(
          (p) => p.category.toLowerCase() === category.toLowerCase(),
        );
      if (circle) posts = posts.filter((p) => p.circleId === circle);
      if (author) posts = posts.filter((p) => p.author.id === author);
      if (q)
        posts = posts.filter((p) =>
          [
            p.title,
            p.body,
            p.category,
            p.location,
            p.author.name,
            p.author.handle,
          ]
            .join(" ")
            .toLowerCase()
            .includes(q),
        );
      return json({
        ok: true,
        posts,
        hasMore,
        nextCursor: hasMore ? cursor + 80 : null,
      });
    }
    if (resource === "posts" && !key && method === "POST") {
      await rate(db, me!.id, "post", 6);
      const data = await body(req);
      const type = string(data.type, 12, "Post type", true);
      if (!["photo", "thought", "guide"].includes(type))
        fail(400, "Choose photo, thought, or guide.");
      const title = string(data.title, 140, "Title", type === "guide");
      const text = string(
        data.body,
        type === "thought" ? 1000 : 10000,
        "Post",
        true,
      );
      const category = string(data.category, 40, "Category") || "Everyday";
      if (!categories.includes(category)) fail(400, "Choose a valid category.");
      const circleId = string(data.circleId, 40, "Circle");
      if (circleId && !circles.some((c) => c.id === circleId))
        fail(400, "Choose a valid circle.");
      const location = string(data.location, 80, "Location");
      const image = await validImage(
        db,
        string(data.image, 2000, "Image URL"),
        me!.id,
      );
      if (type === "photo" && !image)
        fail(400, "Add a photo to your photo post.");
      const pid = id();
      const createdAt = now();
      await run(
        db,
        "INSERT INTO posts(id,author_id,type,title,body,image,category,location,circle_id,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
        pid,
        me!.id,
        type,
        title,
        text,
        image,
        category,
        location,
        circleId,
        createdAt,
      );
      return json(
        {
          ok: true,
          post: {
            id: pid,
            author: me,
            type,
            title,
            body: text,
            image,
            category,
            location,
            circleId,
            createdAt,
            likes: 0,
            comments: 0,
            liked: false,
            saved: false,
          },
        },
        201,
      );
    }
    if (resource === "posts" && key) {
      const p = await getPost(db, key, me);
      if (!action && method === "GET") {
        const rows = await all(
          db,
          "SELECT c.*,p.name,p.handle,p.bio,p.avatar,p.color FROM comments c JOIN profiles p ON p.id=c.user_id WHERE c.post_id=? AND c.user_id NOT IN (SELECT target_id FROM blocks WHERE user_id=?) AND c.user_id NOT IN (SELECT user_id FROM blocks WHERE target_id=?) ORDER BY c.created_at ASC LIMIT 200",
          key,
          me?.id || "",
          me?.id || "",
        );
        return json({
          ok: true,
          post: (await hydrate(db, [p], me))[0] || p,
          comments: rows.map((r) => ({
            id: r.id,
            author: profile({ ...r, id: r.user_id }),
            body: r.body,
            createdAt: r.created_at,
          })),
        });
      }
      if (!action && method === "DELETE") {
        if (p.author.id !== me!.id || p.isExample)
          fail(403, "Only the author can delete this post.");
        await db.batch(
          ["likes", "saves", "comments", "reports"]
            .map((t) =>
              db.prepare(`DELETE FROM ${t} WHERE post_id=?`).bind(key),
            )
            .concat([
              db
                .prepare("DELETE FROM posts WHERE id=? AND author_id=?")
                .bind(key, me!.id),
            ]),
        );
        if (p.image.startsWith("/api/media/")) {
          const mediaId = p.image.split("/").pop()!;
          const used = await first(
            db,
            "SELECT 1 FROM posts WHERE image=? LIMIT 1",
            p.image,
          );
          if (
            !used &&
            (await first(
              db,
              "SELECT 1 FROM uploads WHERE id=? AND user_id=?",
              mediaId,
              me!.id,
            ))
          ) {
            await env.BUCKET.delete(mediaId);
            await run(
              db,
              "DELETE FROM uploads WHERE id=? AND user_id=?",
              mediaId,
              me!.id,
            );
          }
        }
        return json({ ok: true });
      }
      if ((action === "like" || action === "save") && method === "POST")
        return json({
          ok: true,
          active: await toggle(
            db,
            action === "like" ? "likes" : "saves",
            "post_id",
            me!.id,
            key,
          ),
        });
      if (action === "comments" && method === "POST") {
        await rate(db, me!.id, "comment", 15);
        const text = string((await body(req)).body, 2000, "Comment", true);
        const cid = id();
        const createdAt = now();
        await run(
          db,
          "INSERT INTO comments(id,user_id,post_id,body,created_at) VALUES (?,?,?,?,?)",
          cid,
          me!.id,
          key,
          text,
          createdAt,
        );
        return json(
          { ok: true, comment: { id: cid, author: me, body: text, createdAt } },
          201,
        );
      }
      if (action === "report" && method === "POST") {
        const reason = string((await body(req)).reason, 500, "Reason", true);
        await run(
          db,
          "INSERT INTO reports(user_id,post_id,reason,created_at) VALUES (?,?,?,?) ON CONFLICT(user_id,post_id) DO UPDATE SET reason=excluded.reason,created_at=excluded.created_at",
          me!.id,
          key,
          reason,
          now(),
        );
        return json({
          ok: true,
          message:
            "Report saved. This post is hidden from your feed. Reports are stored for the site owner; review is not instant.",
        });
      }
    }
    if (
      resource === "profiles" &&
      key &&
      ["follow", "block"].includes(action) &&
      method === "POST"
    ) {
      if (key === me!.id) fail(400, "You cannot follow or block yourself.");
      await getProfile(db, key);
      if (action === "follow" && (await blocked(db, me!.id, key)))
        fail(403, "Unblock this person before following.");
      const active = await toggle(
        db,
        action === "follow" ? "follows" : "blocks",
        "target_id",
        me!.id,
        key,
      );
      if (action === "block" && active)
        await run(
          db,
          "DELETE FROM follows WHERE (user_id=? AND target_id=?) OR (user_id=? AND target_id=?)",
          me!.id,
          key,
          key,
          me!.id,
        );
      return json({ ok: true, active });
    }
    if (resource === "blocks" && method === "GET") {
      required(me);
      const rows = await all(
        db,
        "SELECT target_id FROM blocks WHERE user_id=?",
        me!.id,
      );
      return json({
        ok: true,
        profiles: await Promise.all(
          rows.map((r) => getProfile(db, r.target_id)),
        ),
      });
    }
    if (
      resource === "circles" &&
      key &&
      action === "join" &&
      method === "POST"
    ) {
      if (!circles.some((c) => c.id === key)) fail(404, "Circle not found.");
      return json({
        ok: true,
        active: await toggle(db, "memberships", "circle_id", me!.id, key),
      });
    }
    if (resource === "conversations") {
      required(me);
      if (!key && method === "GET") {
        const rows = await all(
          db,
          "SELECT c.*,(SELECT body FROM messages WHERE conversation_id=c.id ORDER BY created_at DESC LIMIT 1) AS last_message,COALESCE((SELECT created_at FROM messages WHERE conversation_id=c.id ORDER BY created_at DESC LIMIT 1),c.created_at) AS updated_at FROM conversations c WHERE (c.user_a=? OR c.user_b=?) AND c.user_a NOT IN (SELECT target_id FROM blocks WHERE user_id=?) AND c.user_b NOT IN (SELECT target_id FROM blocks WHERE user_id=?) AND c.user_a NOT IN (SELECT user_id FROM blocks WHERE target_id=?) AND c.user_b NOT IN (SELECT user_id FROM blocks WHERE target_id=?) ORDER BY updated_at DESC LIMIT 100",
          me!.id,
          me!.id,
          me!.id,
          me!.id,
          me!.id,
          me!.id,
        );
        const conversations = await Promise.all(
          rows.map(async (r) => ({
            id: r.id,
            peer: await getProfile(
              db,
              r.user_a === me!.id ? r.user_b : r.user_a,
            ),
            lastMessage: r.last_message || "",
            updatedAt: r.updated_at,
          })),
        );
        return json({ ok: true, conversations });
      }
      if (!key && method === "POST") {
        const target = string((await body(req)).userId, 256, "Recipient", true);
        if (target === me!.id) fail(400, "Choose someone else to message.");
        const peer = await getProfile(db, target);
        if (peer.isExample)
          fail(
            400,
            "Example profiles cannot receive messages. Invite a friend to start a real conversation.",
          );
        if (await blocked(db, me!.id, target))
          fail(403, "This conversation is not available.");
        const pair = [me!.id, target].sort();
        await run(
          db,
          "INSERT OR IGNORE INTO conversations(id,user_a,user_b,created_at) VALUES (?,?,?,?)",
          id(),
          pair[0],
          pair[1],
          now(),
        );
        const row = await first(
          db,
          "SELECT id FROM conversations WHERE user_a=? AND user_b=?",
          ...pair,
        );
        return json({ ok: true, id: row!.id });
      }
      if (key) {
        const { peer } = await conversation(db, key, me!.id);
        if (method === "GET") {
          const rows = await all(
            db,
            "SELECT * FROM (SELECT * FROM messages WHERE conversation_id=? ORDER BY created_at DESC LIMIT 200) ORDER BY created_at ASC",
            key,
          );
          return json({
            ok: true,
            peer,
            messages: rows.map((r) => ({
              id: r.id,
              senderId: r.sender_id,
              body: r.body,
              createdAt: r.created_at,
            })),
          });
        }
        if (method === "POST") {
          await rate(db, me!.id, "message", 30);
          const text = string((await body(req)).body, 4000, "Message", true);
          const mid = id();
          const createdAt = now();
          await run(
            db,
            "INSERT INTO messages(id,conversation_id,sender_id,body,created_at) VALUES (?,?,?,?,?)",
            mid,
            key,
            me!.id,
            text,
            createdAt,
          );
          return json(
            {
              ok: true,
              message: { id: mid, senderId: me!.id, body: text, createdAt },
            },
            201,
          );
        }
      }
    }
    if (resource === "upload" && method === "POST") {
      await rate(db, me!.id, "upload", 5);
      if (!req.headers.get("content-type")?.startsWith("multipart/form-data"))
        fail(415, "Choose an image file to upload.");
      const stored = await first(
        db,
        "SELECT COUNT(*) AS n FROM uploads WHERE user_id=?",
        me!.id,
      );
      if (Number(stored?.n || 0) >= 100)
        fail(
          400,
          "This early release supports up to 100 uploaded photos per account. Delete older photo posts to make space.",
        );
      const raw = await bytes(req, 5 * 1024 * 1024 + 65536);
      let form: FormData;
      try {
        form = await new Response(raw, {
          headers: { "Content-Type": req.headers.get("content-type")! },
        }).formData();
      } catch {
        fail(400, "Could not read that upload.");
      }
      const file = form!.get("file");
      if (!file || typeof file === "string") fail(400, "Choose an image file.");
      const f = file as File;
      if (f.size > 5 * 1024 * 1024 || f.size === 0)
        fail(413, "Images must be between 1 byte and 5 MB.");
      const data = new Uint8Array(await f.arrayBuffer());
      const mime = f.type;
      const jpeg = data[0] === 255 && data[1] === 216 && data[2] === 255;
      const png =
        data[0] === 137 && data[1] === 80 && data[2] === 78 && data[3] === 71;
      const webp =
        new TextDecoder().decode(data.slice(0, 4)) === "RIFF" &&
        new TextDecoder().decode(data.slice(8, 12)) === "WEBP";
      const gif = new TextDecoder()
        .decode(data.slice(0, 6))
        .match(/^GIF8[79]a$/);
      if (
        !(
          (mime === "image/jpeg" && jpeg) ||
          (mime === "image/png" && png) ||
          (mime === "image/webp" && webp) ||
          (mime === "image/gif" && gif)
        )
      )
        fail(400, "Upload a valid JPEG, PNG, WebP, or GIF image.");
      const fid = id();
      await env.BUCKET.put(fid, data, { httpMetadata: { contentType: mime } });
      try {
        await run(
          db,
          "INSERT INTO uploads(id,user_id,mime,created_at) VALUES (?,?,?,?)",
          fid,
          me!.id,
          mime,
          now(),
        );
      } catch (e) {
        await env.BUCKET.delete(fid);
        throw e;
      }
      return json({ ok: true, url: `/api/media/${fid}` }, 201);
    }
    if (resource === "account") {
      required(me);
      if (key === "export" && method === "GET") {
        const [
          posts,
          comments,
          saves,
          follows,
          memberships,
          messages,
          blocks,
          reports,
          uploads,
          likes,
        ] = await Promise.all([
          all(db, "SELECT * FROM posts WHERE author_id=?", me!.id),
          all(db, "SELECT * FROM comments WHERE user_id=?", me!.id),
          all(db, "SELECT * FROM saves WHERE user_id=?", me!.id),
          all(db, "SELECT * FROM follows WHERE user_id=?", me!.id),
          all(db, "SELECT * FROM memberships WHERE user_id=?", me!.id),
          all(db, "SELECT * FROM messages WHERE sender_id=?", me!.id),
          all(db, "SELECT * FROM blocks WHERE user_id=?", me!.id),
          all(db, "SELECT * FROM reports WHERE user_id=?", me!.id),
          all(db, "SELECT * FROM uploads WHERE user_id=?", me!.id),
          all(db, "SELECT * FROM likes WHERE user_id=?", me!.id),
        ]);
        return json({
          ok: true,
          exportedAt: now(),
          profile: me,
          posts,
          comments,
          saves,
          follows,
          memberships,
          messages,
          blocks,
          reports,
          uploads,
          likes,
        });
      }
      if (!key && method === "DELETE") {
        const uid = me!.id;
        const uploads = await all(
          db,
          "SELECT id FROM uploads WHERE user_id=?",
          uid,
        );
        // Delete uploaded objects before the transaction; DB cleanup is atomic and retryable.
        for (const upload of uploads) await env.BUCKET.delete(upload.id);
        const statements: D1PreparedStatement[] = [];
        for (const table of ["likes", "saves", "comments", "reports"])
          statements.push(
            db
              .prepare(
                `DELETE FROM ${table} WHERE user_id=? OR post_id IN (SELECT id FROM posts WHERE author_id=?)`,
              )
              .bind(uid, uid),
          );
        statements.push(
          db
            .prepare(
              "DELETE FROM messages WHERE conversation_id IN (SELECT id FROM conversations WHERE user_a=? OR user_b=?)",
            )
            .bind(uid, uid),
        );
        statements.push(
          db
            .prepare("DELETE FROM conversations WHERE user_a=? OR user_b=?")
            .bind(uid, uid),
        );
        for (const table of ["follows", "blocks"])
          statements.push(
            db
              .prepare(`DELETE FROM ${table} WHERE user_id=? OR target_id=?`)
              .bind(uid, uid),
          );
        for (const table of ["memberships", "uploads"])
          statements.push(
            db.prepare(`DELETE FROM ${table} WHERE user_id=?`).bind(uid),
          );
        statements.push(
          db.prepare("DELETE FROM posts WHERE author_id=?").bind(uid),
          db.prepare("DELETE FROM profiles WHERE id=?").bind(uid),
        );
        await db.batch(statements);
        return json({
          ok: true,
          message:
            "Your Common profile and content were deleted. Sign out now; signing in again creates a new empty profile.",
        });
      }
    }
    return fail(404, "This endpoint does not exist.");
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status);
    console.error(
      "Common request failed:",
      e instanceof Error ? e.message : "Unknown error",
    );
    return json({ error: "Something went wrong. Please try again." }, 500);
  }
}
