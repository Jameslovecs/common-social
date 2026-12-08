/** Real Cloudflare D1/R2 integration tests. Never connect to production. */
import assert from "node:assert/strict";
import { test, before, after } from "node:test";
import { readFile, readdir } from "node:fs/promises";
import "../scripts/sites-env.mjs";
import { Miniflare } from "miniflare";
import { build } from "esbuild";

let mf;
const origin = "https://common.test";
const people = {
  alice: { id: "test-alice", name: "Alice Test", email: "alice@example.test" },
  bob: { id: "test-bob", name: "Bob Test", email: "bob@example.test" },
  eve: { id: "test-eve", name: "Eve Test", email: "eve@example.test" },
};
async function api(path, { user, method = "GET", body, headers = {} } = {}) {
  const h = new Headers(headers);
  if (user) {
    h.set("oai-authenticated-user-id", people[user]?.id ?? user);
    h.set(
      "oai-authenticated-user-email",
      people[user]?.email ?? `${user}@example.test`,
    );
    h.set("oai-authenticated-user-full-name", people[user]?.name ?? user);
  }
  if (method !== "GET" && !h.has("origin")) h.set("origin", origin);
  if (body && !(body instanceof FormData))
    h.set("content-type", "application/json");
  let payload = body === undefined ? undefined : JSON.stringify(body);
  if (body instanceof FormData) {
    const encoded = new Request(origin, { method: "POST", body });
    h.set("content-type", encoded.headers.get("content-type"));
    payload = new Uint8Array(await encoded.arrayBuffer());
  }
  const response = await mf.dispatchFetch(`${origin}/api${path}`, {
    method,
    headers: h,
    body: payload,
  });
  const type = response.headers.get("content-type") || "";
  const data = type.includes("application/json")
    ? await response.json()
    : await response.arrayBuffer();
  return { status: response.status, data, headers: response.headers };
}
function good(result) {
  assert.ok(
    result.status >= 200 && result.status < 300,
    JSON.stringify(result),
  );
  return result.data;
}

before(async () => {
  const built = await build({
    stdin: {
      contents: `import {handler} from './lib/server.ts';
    export default {async fetch(req, env) {
      const path = new URL(req.url).pathname;
      if (path === '/__test/migrate') {
        for (const sql of await req.json()) await env.DB.prepare(sql).run();
        return Response.json({ok:true});
      }
      if (path === '/__test/reports') return Response.json((await env.DB.prepare('SELECT * FROM reports').all()).results);
      return handler(req, env);
    }}`,
      resolveDir: new URL("..", import.meta.url).pathname,
      loader: "ts",
    },
    bundle: true,
    write: false,
    format: "esm",
    platform: "browser",
    target: "esnext",
  });
  mf = new Miniflare({
    modules: true,
    script: built.outputFiles[0].text,
    compatibilityDate: "2026-05-15",
    cf: false,
    d1Databases: ["DB"],
    r2Buckets: ["BUCKET"],
  });
  await mf.ready;
  const statements = [];
  const files = (await readdir(new URL("../drizzle/", import.meta.url)))
    .filter((f) => f.endsWith(".sql"))
    .sort();
  for (const file of files) {
    const sql = await readFile(
      new URL(`../drizzle/${file}`, import.meta.url),
      "utf8",
    );
    for (const statement of sql.split(
      /-->\s*statement-breakpoint|;(?=\s*(?:CREATE|ALTER|DROP|INSERT|$))/i,
    )) {
      if (statement.trim()) statements.push(statement.trim());
    }
  }
  const migration = await mf.dispatchFetch(`${origin}/__test/migrate`, {
    method: "POST",
    body: JSON.stringify(statements),
  });
  assert.equal(migration.status, 200, await migration.text());
});
after(async () => {
  if (mf) await mf.dispose();
});

// Tests are registered after the backend contract is checked below.

test("public discovery and authenticated shared social flows", async (t) => {
  let postId, conversationId, uploadedUrl;
  await t.test("public feed is usable and examples are disclosed", async () => {
    const bootstrap = good(await api("/bootstrap"));
    assert.equal(bootstrap.me, null);
    assert.ok(bootstrap.circles.length > 0);
    const { posts } = good(await api("/posts"));
    assert.ok(posts.length > 0);
    assert.ok(posts.every((p) => p.isExample === true));
    assert.equal(bootstrap.stats.members, 0);
  });
  await t.test(
    "unauthenticated writes and foreign origins are rejected",
    async () => {
      assert.equal(
        (
          await api("/posts", {
            method: "POST",
            body: { type: "thought", body: "No auth", category: "Everyday" },
          })
        ).status,
        401,
      );
      assert.equal(
        (
          await api("/posts", {
            user: "alice",
            method: "POST",
            headers: { origin: "" },
            body: {},
          })
        ).status,
        403,
      );
      assert.equal(
        (
          await api("/posts", {
            user: "alice",
            method: "POST",
            headers: { origin: "https://evil.test" },
            body: {
              type: "thought",
              body: "Cross origin",
              category: "Everyday",
            },
          })
        ).status,
        403,
      );
    },
  );
  await t.test("three signed-in identities remain separate", async () => {
    for (const user of Object.keys(people)) {
      const result = good(await api("/bootstrap", { user }));
      assert.equal(result.me.id, people[user].id);
      assert.ok(
        result.me.handle.length <= 24,
        "Generated handle must fit the profile editor",
      );
      good(
        await api("/profile", {
          user,
          method: "PUT",
          body: {
            name: result.me.name,
            handle: result.me.handle,
            bio: result.me.bio,
          },
        }),
      );
    }
    const alice = good(
      await api("/profile", {
        user: "alice",
        method: "PUT",
        body: {
          name: "Alice Walker",
          handle: "alice_test",
          bio: "Integration test account",
        },
      }),
    );
    assert.ok(alice);
    const bootstrap = good(await api("/bootstrap", { user: "alice" }));
    assert.equal(bootstrap.me.name, "Alice Walker");
    assert.equal(bootstrap.stats.members, 3);
  });
  await t.test(
    "post is visible to another user and survives a fresh request",
    async () => {
      const created = good(
        await api("/posts", {
          user: "alice",
          method: "POST",
          body: {
            type: "thought",
            title: "",
            body: "Shared croissant discovery test",
            category: "Food",
            location: "Seattle",
            circleId: "food",
          },
        }),
      );
      postId = created.post?.id ?? created.id;
      assert.ok(postId, JSON.stringify(created));
      const bobPosts = good(
        await api("/posts?q=croissant", { user: "bob" }),
      ).posts;
      assert.ok(bobPosts.some((p) => p.id === postId));
      assert.equal(
        good(await api(`/posts/${postId}`)).post.author.id,
        people.alice.id,
      );
      const circle = good(await api("/posts?circle=food")).posts;
      assert.ok(circle.some((p) => p.id === postId));
    },
  );
  await t.test(
    "likes and saves are persisted per user and toggle cleanly",
    async () => {
      assert.equal(
        good(
          await api(`/posts/${postId}/like`, { user: "bob", method: "POST" }),
        ).active,
        true,
      );
      assert.equal(
        good(
          await api(`/posts/${postId}/save`, { user: "bob", method: "POST" }),
        ).active,
        true,
      );
      const bobPost = good(await api(`/posts/${postId}`, { user: "bob" })).post;
      assert.equal(bobPost.liked, true);
      assert.equal(bobPost.saved, true);
      assert.equal(bobPost.likes, 1);
      const alicePost = good(
        await api(`/posts/${postId}`, { user: "alice" }),
      ).post;
      assert.equal(alicePost.liked, false);
      assert.equal(alicePost.saved, false);
      assert.ok(
        good(await api("/posts?feed=saved", { user: "bob" })).posts.some(
          (p) => p.id === postId,
        ),
      );
      assert.equal(
        good(
          await api(`/posts/${postId}/like`, { user: "bob", method: "POST" }),
        ).active,
        false,
      );
    },
  );
  await t.test(
    "comments are shared, untrusted strings stay plain data",
    async () => {
      const body = "<img src=x onerror=alert(1)> Great find";
      good(
        await api(`/posts/${postId}/comments`, {
          user: "bob",
          method: "POST",
          body: { body },
        }),
      );
      const detail = good(await api(`/posts/${postId}`, { user: "alice" }));
      assert.equal(detail.comments.length, 1);
      assert.equal(detail.comments[0].body, body);
      assert.equal(detail.comments[0].author.id, people.bob.id);
    },
  );
  await t.test("following and circle memberships persist", async () => {
    assert.equal(
      good(
        await api(`/profiles/${people.alice.id}/follow`, {
          user: "bob",
          method: "POST",
        }),
      ).active,
      true,
    );
    assert.ok(
      good(await api("/posts?feed=following", { user: "bob" })).posts.some(
        (p) => p.id === postId,
      ),
    );
    assert.equal(
      good(await api("/circles/food/join", { user: "bob", method: "POST" }))
        .active,
      true,
    );
    assert.equal(
      good(await api("/bootstrap", { user: "bob" })).circles.find(
        (c) => c.id === "food",
      ).joined,
      true,
    );
  });
  await t.test(
    "only participants can read or send private messages",
    async () => {
      const conversation = good(
        await api("/conversations", {
          user: "alice",
          method: "POST",
          body: { userId: people.bob.id },
        }),
      );
      conversationId = conversation.id;
      assert.ok(conversationId);
      good(
        await api(`/conversations/${conversationId}`, {
          user: "alice",
          method: "POST",
          body: { body: "Private hello from Alice" },
        }),
      );
      const bob = good(
        await api(`/conversations/${conversationId}`, { user: "bob" }),
      );
      assert.equal(bob.messages[0].body, "Private hello from Alice");
      assert.equal(bob.peer.id, people.alice.id);
      assert.ok(
        [403, 404].includes(
          (await api(`/conversations/${conversationId}`, { user: "eve" }))
            .status,
        ),
      );
      assert.ok(
        [403, 404].includes(
          (
            await api(`/conversations/${conversationId}`, {
              user: "eve",
              method: "POST",
              body: { body: "intrusion" },
            })
          ).status,
        ),
      );
      assert.equal((await api(`/conversations/${conversationId}`)).status, 401);
      assert.equal(
        good(await api("/conversations", { user: "eve" })).conversations.length,
        0,
      );
    },
  );
  await t.test(
    "invalid references and oversized content are rejected",
    async () => {
      assert.ok(
        (
          await api("/posts", {
            user: "alice",
            method: "POST",
            body: {
              type: "thought",
              body: "x".repeat(100_000),
              category: "Food",
            },
          })
        ).status >= 400,
      );
      assert.ok(
        (
          await api("/conversations", {
            user: "alice",
            method: "POST",
            body: { userId: "example-maya" },
          })
        ).status >= 400,
      );
      assert.ok(
        (
          await api("/posts/not-a-post/comments", {
            user: "bob",
            method: "POST",
            body: { body: "Orphan comment" },
          })
        ).status >= 400,
      );
      assert.ok(
        (
          await api("/posts", {
            user: "alice",
            method: "POST",
            body: {
              type: "photo",
              body: "Unsafe image",
              image: "javascript:alert(1)",
              category: "Food",
            },
          })
        ).status >= 400,
      );
    },
  );
  await t.test(
    "uploads reject non-images and excessive image sizes",
    async () => {
      const invalid = new FormData();
      invalid.set(
        "file",
        new File(["<svg onload=alert(1)>"], "bad.svg", {
          type: "image/svg+xml",
        }),
      );
      assert.ok(
        (await api("/upload", { user: "alice", method: "POST", body: invalid }))
          .status >= 400,
      );
      const large = new FormData();
      large.set(
        "file",
        new File([new Uint8Array(12 * 1024 * 1024)], "big.jpg", {
          type: "image/jpeg",
        }),
      );
      assert.ok(
        (await api("/upload", { user: "alice", method: "POST", body: large }))
          .status >= 400,
      );
    },
  );
  await t.test(
    "valid images persist and only their owner can attach them",
    async () => {
      const spoofed = new FormData();
      spoofed.set(
        "file",
        new File(["<script>alert(1)</script>"], "fake.png", {
          type: "image/png",
        }),
      );
      assert.equal(
        (await api("/upload", { user: "eve", method: "POST", body: spoofed }))
          .status,
        400,
      );
      const data = Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jB1kAAAAASUVORK5CYII=",
        "base64",
      );
      const form = new FormData();
      form.set("file", new File([data], "pixel.png", { type: "image/png" }));
      uploadedUrl = good(
        await api("/upload", { user: "eve", method: "POST", body: form }),
      ).url;
      const image = await api(uploadedUrl.replace("/api", ""));
      assert.equal(image.status, 200);
      assert.equal(image.headers.get("content-type"), "image/png");
      assert.equal(image.data.byteLength, data.byteLength);
      assert.equal(
        (
          await api("/posts", {
            user: "bob",
            method: "POST",
            body: {
              type: "photo",
              body: "Stolen attachment",
              image: uploadedUrl,
              category: "Food",
            },
          })
        ).status,
        400,
      );
      const photo = good(
        await api("/posts", {
          user: "eve",
          method: "POST",
          body: {
            type: "photo",
            body: "My photo",
            image: uploadedUrl,
            category: "Food",
          },
        }),
      ).post;
      assert.equal(photo.image, uploadedUrl);
      assert.equal(
        (
          await api(uploadedUrl.replace("/api", ""), {
            user: "bob",
            method: "DELETE",
          })
        ).status,
        404,
      );
      assert.equal(
        (
          await api(uploadedUrl.replace("/api", ""), {
            user: "eve",
            method: "DELETE",
          })
        ).status,
        409,
      );
      const unusedForm = new FormData();
      unusedForm.set(
        "file",
        new File([data], "unused.png", { type: "image/png" }),
      );
      const unused = good(
        await api("/upload", { user: "eve", method: "POST", body: unusedForm }),
      ).url.replace("/api", "");
      good(await api(unused, { user: "eve", method: "DELETE" }));
      assert.equal((await api(unused)).status, 404);
      assert.equal(
        (await api(unused, { user: "eve", method: "DELETE" })).status,
        404,
      );
    },
  );
  await t.test(
    "reports persist, and blocking prevents contact and hides posts",
    async () => {
      good(
        await api(`/posts/${postId}/report`, {
          user: "bob",
          method: "POST",
          body: { reason: "Integration test report" },
        }),
      );
      const reports = await (
        await mf.dispatchFetch(`${origin}/__test/reports`)
      ).json();
      assert.ok(
        reports.some(
          (r) => r.user_id === people.bob.id && r.post_id === postId,
        ),
      );
      assert.equal(
        good(
          await api(`/profiles/${people.alice.id}/block`, {
            user: "bob",
            method: "POST",
          }),
        ).active,
        true,
      );
      assert.ok(
        good(await api("/blocks", { user: "bob" })).profiles.some(
          (p) => p.id === people.alice.id,
        ),
      );
      assert.ok(
        !good(await api("/posts", { user: "bob" })).posts.some(
          (p) => p.id === postId,
        ),
      );
      assert.ok(
        (
          await api(`/conversations/${conversationId}`, {
            user: "alice",
            method: "POST",
            body: { body: "Blocked contact" },
          })
        ).status >= 400,
      );
      assert.equal(
        good(
          await api(`/profiles/${people.alice.id}/block`, {
            user: "bob",
            method: "POST",
          }),
        ).active,
        false,
      );
    },
  );
  await t.test(
    "post deletion checks ownership and removes the post",
    async () => {
      assert.ok(
        [403, 404].includes(
          (await api(`/posts/${postId}`, { user: "bob", method: "DELETE" }))
            .status,
        ),
      );
      good(await api(`/posts/${postId}`, { user: "alice", method: "DELETE" }));
      assert.equal((await api(`/posts/${postId}`)).status, 404);
      assert.ok(!good(await api("/posts")).posts.some((p) => p.id === postId));
    },
  );
  await t.test(
    "search and saved history survive pagination beyond 80 posts",
    async () => {
      const statements = Array.from(
        { length: 85 },
        (_, i) =>
          `INSERT INTO posts(id,author_id,type,title,body,image,category,location,circle_id,created_at) VALUES ('history-${i}','test-alice','thought','','${i === 0 ? "Archived uniqueaardvark" : `History item ${i}`}','','Everyday','','life','${new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString()}')`,
      );
      const seeded = await mf.dispatchFetch(`${origin}/__test/migrate`, {
        method: "POST",
        body: JSON.stringify(statements),
      });
      assert.equal(seeded.status, 200, await seeded.text());
      good(await api("/posts/history-0/save", { user: "bob", method: "POST" }));
      assert.ok(
        good(await api("/posts?feed=saved", { user: "bob" })).posts.some(
          (p) => p.id === "history-0",
        ),
      );
      assert.ok(
        good(await api("/posts?q=uniqueaardvark")).posts.some(
          (p) => p.id === "history-0",
        ),
      );
      const first = good(await api("/posts?author=test-alice"));
      assert.equal(first.posts.length, 80);
      assert.equal(first.hasMore, true);
      assert.equal(first.nextCursor, 80);
      const second = good(
        await api(`/posts?author=test-alice&cursor=${first.nextCursor}`),
      );
      assert.equal(second.posts.length, 5);
      assert.equal(second.hasMore, false);
      assert.equal(
        new Set([...first.posts, ...second.posts].map((p) => p.id)).size,
        85,
      );
      assert.ok(second.posts.some((p) => p.id === "history-0"));
      assert.equal((await api("/posts?cursor=-1")).status, 400);
    },
  );
  await t.test(
    "account export is private and deletion removes content and uploads",
    async () => {
      assert.equal((await api("/account/export")).status, 401);
      const exported = good(await api("/account/export", { user: "eve" }));
      assert.equal(exported.profile.id, people.eve.id);
      assert.ok(exported.posts.every((p) => p.author_id === people.eve.id));
      assert.ok(exported.uploads.length > 0);
      good(await api("/account", { user: "eve", method: "DELETE" }));
      assert.equal((await api(uploadedUrl.replace("/api", ""))).status, 404);
      assert.ok(
        !good(await api("/posts")).posts.some(
          (p) => p.author.id === people.eve.id,
        ),
      );
      assert.ok(
        !good(await api("/bootstrap")).profiles.some(
          (p) => p.id === people.eve.id,
        ),
      );
    },
  );
  await t.test("rapid posting is rate limited on the server", async () => {
    for (let i = 0; i < 6; i++)
      good(
        await api("/posts", {
          user: "test-rate",
          method: "POST",
          body: {
            type: "thought",
            body: `Rate test ${i}`,
            category: "Everyday",
          },
        }),
      );
    assert.equal(
      (
        await api("/posts", {
          user: "test-rate",
          method: "POST",
          body: { type: "thought", body: "Too many", category: "Everyday" },
        })
      ).status,
      429,
    );
  });
});
