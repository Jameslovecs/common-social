"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Compass,
  Radio,
  Users,
  MessageCircle,
  Bookmark,
  User,
  Plus,
  Search,
  Heart,
  MapPin,
  SlidersHorizontal,
  Sparkles,
  BookOpen,
  Grid2X2,
  Settings2,
  ChevronRight,
  X,
  LoaderCircle,
  Leaf,
  Check,
} from "lucide-react";
import {
  api,
  send,
  categories,
  relativeTime,
  type Profile,
  type Circle,
  type Post,
} from "../components/common/types";
import { Avatar, Logo, Empty, SignIn } from "../components/common/ui";
import { Compose } from "../components/common/compose";
import { Detail } from "../components/common/detail";
import { Messages } from "../components/common/messages";
import { Settings } from "../components/common/settings";
type View = "discover" | "pulse" | "circles" | "messages" | "saved" | "profile";
const navItems = [
  { id: "discover", label: "Discover", Icon: Compass },
  { id: "pulse", label: "Pulse", Icon: Radio },
  { id: "circles", label: "Circles", Icon: Users },
  { id: "messages", label: "Messages", Icon: MessageCircle },
  { id: "saved", label: "Saved", Icon: Bookmark },
] as const;
export default function Home() {
  const [me, setMe] = useState<Profile | null>(null),
    [profiles, setProfiles] = useState<Profile[]>([]),
    [circles, setCircles] = useState<Circle[]>([]),
    [view, setView] = useState<View>("discover"),
    [posts, setPosts] = useState<Post[]>([]),
    [query, setQuery] = useState(""),
    [search, setSearch] = useState(""),
    [category, setCategory] = useState("All"),
    [feed, setFeed] = useState("discover"),
    [activeCircle, setActiveCircle] = useState<Circle | null>(null),
    [profile, setProfile] = useState<Profile | null>(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [compose, setCompose] = useState(false),
    [auth, setAuth] = useState(false),
    [settings, setSettings] = useState(false),
    [detail, setDetail] = useState(""),
    [notice, setNotice] = useState(""),
    [cursor, setCursor] = useState<number | null>(null),
    [moreLoading, setMoreLoading] = useState(false),
    [circleTab, setCircleTab] = useState("all"),
    [initialPeer, setInitialPeer] = useState<Profile | null>(null),
    [stats, setStats] = useState({ posts: 0, members: 0 });
  const actionLocks = useRef(new Set<string>());
  const requestId = useRef(0);
  const toast = useCallback((s: string) => {
    setNotice(s);
  }, []);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 4500);
    return () => clearTimeout(t);
  }, [notice]);
  const bootstrap = useCallback(async () => {
    try {
      const r = await api<{
        me: Profile | null;
        profiles: Profile[];
        circles: Circle[];
        stats: { posts: number; members: number };
      }>("/bootstrap");
      setMe(r.me);
      setProfiles(r.profiles);
      setCircles(r.circles);
      setStats(r.stats);
      return r.me;
    } catch (e) {
      setError((e as Error).message);
      return null;
    }
  }, []);
  useEffect(() => {
    void bootstrap();
    const id = new URLSearchParams(location.search).get("post");
    if (id) setDetail(id);
    const onPop = () =>
      setDetail(new URLSearchParams(location.search).get("post") || "");
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [bootstrap]);
  useEffect(() => {
    const t = setTimeout(() => setSearch(query), 300);
    return () => clearTimeout(t);
  }, [query]);
  const loadPosts = useCallback(
    async (append = false) => {
      const rid = ++requestId.current;
      if (append) setMoreLoading(true);
      else setLoading(true);
      setError("");
      const params = new URLSearchParams({
        feed: view === "pulse" ? "pulse" : view === "saved" ? "saved" : feed,
      });
      if (search) params.set("q", search);
      if (category !== "All") params.set("category", category);
      if (activeCircle) params.set("circle", activeCircle.id);
      if (view === "profile" && (profile || me))
        params.set("author", (profile || me)!.id);
      if (append && cursor) params.set("cursor", String(cursor));
      try {
        const r = await api<{
          posts: Post[];
          nextCursor?: number;
          hasMore?: boolean;
        }>("/posts?" + params);
        if (rid !== requestId.current) return;
        setPosts((prev) =>
          append
            ? [
                ...prev,
                ...r.posts.filter((p) => !prev.some((old) => old.id === p.id)),
              ]
            : r.posts,
        );
        setCursor(r.hasMore ? r.nextCursor || null : null);
      } catch (e) {
        if (rid === requestId.current) setError((e as Error).message);
      } finally {
        if (rid === requestId.current) {
          setLoading(false);
          setMoreLoading(false);
        }
      }
    },
    [
      view,
      feed,
      search,
      category,
      activeCircle?.id,
      profile?.id,
      me?.id,
      cursor,
    ],
  );
  useEffect(() => {
    if (view === "messages" || (view === "circles" && !activeCircle)) return;
    void loadPosts();
  }, [view, feed, search, category, activeCircle?.id, profile?.id, me?.id]);
  function navigate(v: View) {
    setView(v);
    setActiveCircle(null);
    setProfile(null);
    setCategory("All");
    setQuery("");
    setSearch("");
    setFeed("discover");
    setInitialPeer(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function requireAuth(action: () => void) {
    if (!me) setAuth(true);
    else action();
  }
  function openPost(p: Post | string) {
    const id = typeof p === "string" ? p : p.id;
    setDetail(id);
    history.pushState(null, "", "/?post=" + encodeURIComponent(id));
  }
  function closePost() {
    setDetail("");
    history.replaceState(null, "", "/");
  }
  function openProfile(p: Profile) {
    closePost();
    setProfile(p);
    setView("profile");
    setQuery("");
    setSearch("");
    setCategory("All");
    setActiveCircle(null);
    setFeed("discover");
  }
  async function toggle(p: Post, kind: "like" | "save") {
    requireAuth(async () => {
      const key = p.id + kind;
      if (actionLocks.current.has(key)) return;
      actionLocks.current.add(key);
      try {
        const result = await api<{ active: boolean }>(
          "/posts/" + p.id + "/" + kind,
          send({}),
        );
        setPosts((prev) =>
          prev
            .filter(
              (x) =>
                !(
                  view === "saved" &&
                  kind === "save" &&
                  !result.active &&
                  x.id === p.id
                ),
            )
            .map((x) =>
              x.id === p.id
                ? kind === "like"
                  ? {
                      ...x,
                      liked: result.active,
                      likes:
                        x.likes +
                        (result.active === x.liked
                          ? 0
                          : result.active
                            ? 1
                            : -1),
                    }
                  : { ...x, saved: result.active }
                : x,
            ),
        );
        if (kind === "save")
          toast(
            result.active ? "Saved for a little later" : "Removed from saved",
          );
      } catch (e) {
        toast((e as Error).message);
      } finally {
        actionLocks.current.delete(key);
      }
    });
  }
  async function join(c: Circle) {
    requireAuth(async () => {
      try {
        await api("/circles/" + c.id + "/join", send({}));
        await bootstrap();
        setActiveCircle((old) =>
          old?.id === c.id
            ? {
                ...old,
                joined: !old.joined,
                members: old.members + (old.joined ? -1 : 1),
              }
            : old,
        );
        toast(
          c.joined
            ? "You left the circle"
            : "You’re in. Welcome to " + c.name + "!",
        );
      } catch (e) {
        toast((e as Error).message);
      }
    });
  }
  function showCircle(c: Circle) {
    setView("circles");
    setActiveCircle(c);
    setCategory("All");
    setQuery("");
    setSearch("");
    setFeed("discover");
  }
  const displayProfile = profile?.id === me?.id ? me : profile || me;
  const title = activeCircle
    ? activeCircle.name
    : view === "pulse"
      ? "A little more in the moment."
      : view === "circles"
        ? "Find your kind of people."
        : view === "messages"
          ? "Keep the conversation going."
          : view === "saved"
            ? "Good finds. Kept close."
            : view === "profile"
              ? "Your corner of Common."
              : "Life looks good from here.";
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <button
          className="brand-button"
          onClick={() => navigate("discover")}
          aria-label="Common home"
        >
          <Logo />
        </button>
        <p className="brand-caption">A little more connected.</p>
        <nav className="main-nav" aria-label="Main navigation">
          {navItems.map((n) => (
            <button
              key={n.id}
              className={"nav-item " + (view === n.id ? "active" : "")}
              onClick={() => navigate(n.id)}
            >
              <n.Icon size={22} strokeWidth={view === n.id ? 2.3 : 1.75} />
              <span>{n.label}</span>
              {view === n.id && <span className="nav-indicator" />}
            </button>
          ))}
          <button
            className={"nav-item " + (view === "profile" ? "active" : "")}
            onClick={() => navigate("profile")}
          >
            <User size={22} strokeWidth={1.75} />
            <span>My profile</span>
          </button>
        </nav>
        <button
          className="primary create-button"
          onClick={() => requireAuth(() => setCompose(true))}
        >
          <Plus size={21} />
          Create a post
        </button>
        <div className="sidebar-bottom">
          <div className="sidebar-note">
            <span className="small-flower">✳</span>
            <strong>
              Less noise.
              <br />
              More life.
            </strong>
            <p>
              Something worth sharing.
              <br />
              Someone worth knowing.
            </p>
          </div>
          {me ? (
            <button
              className="account-button"
              onClick={() => setSettings(true)}
            >
              <Avatar person={me} />
              <span>
                <strong>{me.name}</strong>
                <small>@{me.handle}</small>
              </span>
              <Settings2 size={18} />
            </button>
          ) : (
            <button className="account-button" onClick={() => setAuth(true)}>
              <span className="avatar guest">
                <User size={20} />
              </span>
              <span>
                <strong>Make yourself at home</strong>
                <small>Sign in to Common</small>
              </span>
            </button>
          )}
          <div className="sidebar-links">
            <a href="/about">About & privacy</a>
            <span>Common © 2026</span>
          </div>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="mobile-brand">
            <Logo />
          </div>
          <div className="breadcrumb">
            <span>YOUR EVERYDAY, REIMAGINED</span>
            <span className="beta-badge">EARLY ACCESS</span>
          </div>
          <div className="search-box">
            <Search size={19} />
            <input
              placeholder="Search ideas, places, people…"
              aria-label="Search posts"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                if (
                  view === "messages" ||
                  (view === "circles" && !activeCircle)
                )
                  navigate("discover");
                setQuery(e.target.value);
              }}
            />
            {query && (
              <button
                className="icon-button"
                aria-label="Clear search"
                onClick={() => setQuery("")}
              >
                <X size={16} />
              </button>
            )}
            <span className="search-shortcut">⌕</span>
          </div>
          <button
            className="top-avatar"
            aria-label={me ? "Open profile settings" : "Sign in"}
            onClick={() => (me ? setSettings(true) : setAuth(true))}
          >
            {me ? <Avatar person={me} /> : <User size={20} />}
          </button>
        </header>
        <main
          className={
            "content-layout " + (view === "messages" ? "full-width" : "")
          }
        >
          <section className="primary-content">
            <div className="page-heading">
              <div>
                <div className="eyebrow">
                  <span className="tiny-flower">✳</span>
                  {view === "discover"
                    ? "A WORLD OF LITTLE DISCOVERIES"
                    : view === "pulse"
                      ? "THE EVERYDAY CONVERSATION"
                      : view === "circles"
                        ? "SMALL CIRCLES. BIG CONNECTIONS."
                        : view === "saved"
                          ? "YOUR PERSONAL COLLECTION"
                          : view === "messages"
                            ? "SOME THINGS ARE BETTER ONE TO ONE"
                            : "A SPACE TO BE YOURSELF"}
                </div>
                <h1>{title}</h1>
                <p>
                  {view === "discover"
                    ? "Find inspiration, share your everyday, and meet your people."
                    : view === "pulse"
                      ? "Small thoughts, honest questions, and everything in between."
                      : view === "circles"
                        ? "Shared interests are a pretty good place to start."
                        : view === "saved"
                          ? "The ideas you want to come back to."
                          : view === "messages"
                            ? "Trade a tip. Make a plan. Say hello."
                            : profile
                              ? "The things they love, know, and want to share."
                              : "Share a little of what makes you, you."}
                </p>
              </div>
              {view === "discover" && (
                <div className="heading-ornament" aria-hidden="true">
                  ✳
                </div>
              )}
            </div>
            {view === "messages" ? (
              <Messages
                me={me}
                profiles={profiles}
                onAuth={() => setAuth(true)}
                initialPeer={initialPeer}
              />
            ) : view === "circles" && !activeCircle ? (
              <>
                <div className="feed-tabs">
                  <button
                    className={circleTab === "all" ? "active" : ""}
                    onClick={() => setCircleTab("all")}
                  >
                    Explore circles
                  </button>
                  <button
                    className={circleTab === "joined" ? "active" : ""}
                    onClick={() => {
                      if (!me) {
                        setAuth(true);
                        return;
                      }
                      setCircleTab("joined");
                    }}
                  >
                    Your circles
                  </button>
                </div>
                <div className="circles-grid">
                  {circles
                    .filter((c) => circleTab === "all" || c.joined)
                    .map((c) => (
                      <article key={c.id} className="circle-card">
                        <button
                          className="circle-cover"
                          style={{ background: c.color || "#eaf0df" }}
                          onClick={() => showCircle(c)}
                        >
                          <span>{c.emoji}</span>
                          <span className="circle-cover-pattern">✳</span>
                        </button>
                        <div className="circle-card-body">
                          <button
                            className="unstyled"
                            onClick={() => showCircle(c)}
                          >
                            <h2>{c.name}</h2>
                          </button>
                          <p>{c.description}</p>
                          <div>
                            <span>
                              {c.members}{" "}
                              {c.members === 1 ? "member" : "members"}
                            </span>
                            <button
                              className={
                                c.joined
                                  ? "small-button joined"
                                  : "small-button"
                              }
                              onClick={() => void join(c)}
                            >
                              {c.joined ? (
                                <>
                                  <Check size={14} />
                                  Joined
                                </>
                              ) : (
                                "Join circle"
                              )}
                            </button>
                          </div>
                        </div>
                      </article>
                    ))}
                </div>
                {circleTab === "joined" && !circles.some((c) => c.joined) && (
                  <Empty
                    title="There’s a circle for you."
                    body="Explore a few interests and join your first circle."
                    action={
                      <button
                        className="primary"
                        onClick={() => setCircleTab("all")}
                      >
                        Explore circles
                      </button>
                    }
                  />
                )}
              </>
            ) : (
              <>
                {activeCircle && (
                  <div className="circle-banner">
                    <span>{activeCircle.emoji}</span>
                    <div>
                      <p>{activeCircle.description}</p>
                      <small>{activeCircle.members} members</small>
                    </div>
                    <button
                      className="small-button"
                      onClick={() => void join(activeCircle)}
                    >
                      {activeCircle.joined ? "Joined" : "Join circle"}
                    </button>
                    <button
                      className="icon-button"
                      aria-label="Back to all circles"
                      onClick={() => setActiveCircle(null)}
                    >
                      <X size={19} />
                    </button>
                  </div>
                )}
                {view === "profile" &&
                  (displayProfile ? (
                    <div className="profile-card">
                      <Avatar person={displayProfile} size="large" />
                      <div>
                        <h2>{displayProfile.name}</h2>
                        <p>@{displayProfile.handle}</p>
                        <p>
                          {displayProfile.bio ||
                            "Collecting little moments and good ideas."}
                        </p>
                        {displayProfile.id.startsWith("example-") && (
                          <span className="example-label">Example profile</span>
                        )}
                      </div>
                      {displayProfile.id === me?.id ? (
                        <button
                          className="small-button"
                          onClick={() => setSettings(true)}
                        >
                          <Settings2 size={16} />
                          Edit profile
                        </button>
                      ) : (
                        !displayProfile.id.startsWith("example-") && (
                          <button
                            className="small-button"
                            onClick={() =>
                              requireAuth(() => {
                                setInitialPeer(displayProfile);
                                setView("messages");
                              })
                            }
                          >
                            <MessageCircle size={16} />
                            Message
                          </button>
                        )
                      )}
                    </div>
                  ) : (
                    <Empty
                      title="Your story belongs here."
                      body="Create a profile, share what you love, and find a little more in common."
                      action={
                        <button
                          className="primary"
                          onClick={() => setAuth(true)}
                        >
                          Join Common
                        </button>
                      }
                    />
                  ))}
                {view === "discover" && (
                  <div className="feed-tabs">
                    <button
                      className={feed === "discover" ? "active" : ""}
                      onClick={() => setFeed("discover")}
                    >
                      <Sparkles size={16} />
                      For you
                    </button>
                    <button
                      className={feed === "following" ? "active" : ""}
                      onClick={() => requireAuth(() => setFeed("following"))}
                    >
                      Following
                    </button>
                    <span className="feed-label">
                      <Grid2X2 size={15} />A fresh perspective
                    </span>
                  </div>
                )}
                {view === "pulse" && (
                  <button
                    className="pulse-compose"
                    onClick={() => requireAuth(() => setCompose(true))}
                  >
                    {me ? (
                      <Avatar person={me} />
                    ) : (
                      <span className="avatar guest">
                        <User size={20} />
                      </span>
                    )}
                    <span>What’s worth sharing today?</span>
                    <Plus size={22} />
                  </button>
                )}
                {(view !== "profile" || displayProfile) && (
                  <>
                    <div className="category-row">
                      {categories.map((c) => (
                        <button
                          className={category === c ? "selected" : ""}
                          key={c}
                          onClick={() => setCategory(c)}
                        >
                          {c === "All" ? "All interests" : c}
                        </button>
                      ))}
                    </div>
                    {search && (
                      <p className="search-results">
                        Results for <strong>“{search}”</strong>
                      </p>
                    )}
                    {view === "saved" && !me ? (
                      <Empty
                        title="Keep the good stuff."
                        body="Save inspiring posts and useful guides to your own collection."
                        action={
                          <button
                            className="primary"
                            onClick={() => setAuth(true)}
                          >
                            Sign in to save
                          </button>
                        }
                      />
                    ) : loading ? (
                      <div className="masonry skeleton-grid">
                        {[1, 2, 3, 4, 5, 6].map((i) => (
                          <div className="skeleton-card" key={i}>
                            <div />
                            <span />
                            <span />
                          </div>
                        ))}
                      </div>
                    ) : error ? (
                      <div className="error-state">
                        <p role="alert">{error}</p>
                        <button
                          className="small-button"
                          onClick={() => void loadPosts()}
                        >
                          Try again
                        </button>
                      </div>
                    ) : posts.length === 0 ? (
                      <Empty
                        title={
                          search
                            ? "No finds just yet."
                            : view === "saved"
                              ? "Your collection starts here."
                              : feed === "following"
                                ? "A feed full of your people."
                                : "Be the first to share."
                        }
                        body={
                          search
                            ? "Try another word or choose a different interest."
                            : view === "saved"
                              ? "Tap the bookmark on a post to keep it for later."
                              : feed === "following"
                                ? "Follow members from their posts to see what they share here."
                                : "A good find, a small thought, a useful tip. It all belongs here."
                        }
                        action={
                          <button
                            className="primary"
                            onClick={() =>
                              view === "saved" || feed === "following"
                                ? navigate("discover")
                                : requireAuth(() => setCompose(true))
                            }
                          >
                            {view === "saved" || feed === "following"
                              ? "Explore Discover"
                              : "Create a post"}
                          </button>
                        }
                      />
                    ) : (
                      <div
                        className={view === "pulse" ? "pulse-feed" : "masonry"}
                      >
                        {posts.map((p, i) => (
                          <article
                            className={
                              "post-card " +
                              (!p.image ? "text-card" : "") +
                              " " +
                              (p.type === "thought" ? "thought-card" : "")
                            }
                            key={p.id}
                          >
                            {p.image ? (
                              <button
                                className={"post-image image-" + (i % 4)}
                                onClick={() => openPost(p)}
                              >
                                <img
                                  src={p.image}
                                  alt={p.title || "Shared community photo"}
                                  loading={i < 4 ? "eager" : "lazy"}
                                />
                                {p.type === "guide" && (
                                  <span className="guide-badge">
                                    <BookOpen size={13} />
                                    FIELD NOTES
                                  </span>
                                )}
                                <span className="image-category">
                                  {p.category}
                                </span>
                              </button>
                            ) : (
                              <div className="text-card-top">
                                <span>
                                  {p.type === "thought"
                                    ? "A LITTLE THOUGHT"
                                    : p.category.toUpperCase()}
                                </span>
                                <span>✳</span>
                              </div>
                            )}
                            <div className="post-card-content">
                              <button
                                className="post-text"
                                onClick={() => openPost(p)}
                              >
                                {p.title && <h2>{p.title}</h2>}
                                {(!p.image || view === "pulse") && (
                                  <p>{p.body}</p>
                                )}
                              </button>
                              {p.location && (
                                <div className="post-location">
                                  <MapPin size={12} />
                                  {p.location}
                                </div>
                              )}
                              <div className="card-meta">
                                <button
                                  className="author-button"
                                  onClick={() => openProfile(p.author)}
                                >
                                  <Avatar person={p.author} size="small" />
                                  <span>
                                    {p.author.name}
                                    {p.isExample && <small>Example</small>}
                                  </span>
                                </button>
                                <div className="card-actions">
                                  <button
                                    className={p.liked ? "liked" : ""}
                                    aria-label={
                                      p.liked
                                        ? "Unlike " + (p.title || "post")
                                        : "Like " + (p.title || "post")
                                    }
                                    onClick={() => void toggle(p, "like")}
                                  >
                                    <Heart
                                      size={17}
                                      fill={p.liked ? "currentColor" : "none"}
                                    />
                                    <span>{p.likes > 0 ? p.likes : ""}</span>
                                  </button>
                                  <button
                                    className={p.saved ? "saved" : ""}
                                    aria-label={
                                      p.saved ? "Unsave post" : "Save post"
                                    }
                                    onClick={() => void toggle(p, "save")}
                                  >
                                    <Bookmark
                                      size={17}
                                      fill={p.saved ? "currentColor" : "none"}
                                    />
                                  </button>
                                </div>
                              </div>
                              {view === "pulse" && (
                                <button
                                  className="pulse-replies"
                                  onClick={() => openPost(p)}
                                >
                                  <MessageCircle size={15} />
                                  {p.comments} replies
                                  <span>{relativeTime(p.createdAt)}</span>
                                </button>
                              )}
                            </div>
                          </article>
                        ))}
                      </div>
                    )}
                    {cursor && !loading && (
                      <button
                        className="load-more small-button"
                        disabled={moreLoading}
                        onClick={() => void loadPosts(true)}
                      >
                        {moreLoading ? (
                          <LoaderCircle size={17} className="spin" />
                        ) : null}
                        {moreLoading ? "Loading more…" : "Discover more"}
                      </button>
                    )}
                  </>
                )}
              </>
            )}
          </section>
          {view !== "messages" && (
            <aside className="right-rail">
              <div className="daily-note">
                <div className="daily-note-top">
                  <span>THE COMMON THREAD</span>
                  <Leaf size={17} />
                </div>
                <h2>
                  Ordinary days.
                  <br />
                  <em>Extraordinary finds.</em>
                </h2>
                <p>
                  Your next favorite thing probably comes from someone just like
                  you.
                </p>
                <div className="note-flower" aria-hidden="true">
                  ✳
                </div>
                <button onClick={() => requireAuth(() => setCompose(true))}>
                  Share your everyday <Plus size={17} />
                </button>
              </div>
              <div className="rail-heading">
                <h3>Find your circle</h3>
                <button
                  aria-label="Explore all circles"
                  onClick={() => navigate("circles")}
                >
                  <ChevronRight size={19} />
                </button>
              </div>
              <div className="rail-circles">
                {circles.slice(0, 4).map((c) => (
                  <button
                    className="rail-circle"
                    key={c.id}
                    onClick={() => showCircle(c)}
                  >
                    <span
                      className="circle-emoji"
                      style={{ background: c.color }}
                    >
                      {c.emoji}
                    </span>
                    <span>
                      <strong>{c.name}</strong>
                      <small>{c.members} members · Explore</small>
                    </span>
                    <ChevronRight size={16} />
                  </button>
                ))}
              </div>
              <div className="welcome-card">
                <span className="welcome-tag">GROWING TOGETHER</span>
                <h3>
                  A small beginning.
                  <br />A lot in common.
                </h3>
                <p>
                  We’re just getting started. Example posts offer a little
                  inspiration; real stories start with you.
                </p>
                <span className="community-count">
                  {stats.members} {stats.members === 1 ? "member" : "members"} ·{" "}
                  {stats.posts} community posts
                </span>
                <button
                  className="text-button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(location.origin);
                      toast("Common link copied. Share it with your people.");
                    } catch {
                      toast("Share Common: " + location.origin);
                    }
                  }}
                >
                  Invite a friend <Plus size={15} />
                </button>
              </div>
              <div className="rail-footer">
                <a href="/about">About Common</a>
                <a href="/about#privacy">Privacy</a>
                <a href="/about#guidelines">Community guidelines</a>
                <p>Made for a life well shared.</p>
              </div>
            </aside>
          )}
        </main>
      </div>
      <nav className="mobile-nav" aria-label="Mobile navigation">
        {navItems.map((n) => (
          <button
            className={view === n.id ? "active" : ""}
            key={n.id}
            onClick={() => navigate(n.id)}
          >
            <n.Icon size={22} />
            <span>{n.label}</span>
          </button>
        ))}
        <button
          className={view === "profile" ? "active" : ""}
          onClick={() => navigate("profile")}
        >
          <User size={22} />
          <span>You</span>
        </button>
      </nav>
      <button
        className="mobile-create"
        aria-label="Create a post"
        onClick={() => requireAuth(() => setCompose(true))}
      >
        <Plus size={25} />
      </button>
      {compose && (
        <Compose
          initialType={view === "pulse" ? "thought" : "photo"}
          circles={circles}
          onClose={() => setCompose(false)}
          onCreated={() => {
            setCompose(false);
            toast("Your post is out in the world.");
            void bootstrap();
            void loadPosts();
          }}
        />
      )}
      {detail && (
        <Detail
          id={detail}
          me={me}
          onClose={closePost}
          onChange={() => {
            void loadPosts();
            void bootstrap();
          }}
          onAuth={() => setAuth(true)}
          onProfile={openProfile}
          toast={toast}
        />
      )}{" "}
      {settings && me && (
        <Settings
          me={me}
          onClose={() => setSettings(false)}
          onSaved={() => {
            void bootstrap();
            void loadPosts();
          }}
          toast={toast}
        />
      )}{" "}
      {auth && <SignIn onClose={() => setAuth(false)} />}{" "}
      {notice && (
        <div className="toast" role="status">
          <Check size={18} />
          {notice}
          <button
            className="icon-button"
            aria-label="Dismiss notification"
            onClick={() => setNotice("")}
          >
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
