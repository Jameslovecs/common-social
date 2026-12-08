"use client";
import { useEffect, useState, type FormEvent } from "react";
import {
  Heart,
  Bookmark,
  Share2,
  MapPin,
  Flag,
  Trash2,
  UserX,
  Send,
  MoreHorizontal,
  BookOpen,
} from "lucide-react";
import {
  api,
  send,
  relativeTime,
  type Post,
  type Profile,
  type Comment,
} from "./types";
import { Avatar, Modal } from "./ui";
export function Detail({
  id,
  me,
  onClose,
  onChange,
  onAuth,
  onProfile,
  toast,
}: {
  id: string;
  me: Profile | null;
  onClose: () => void;
  onChange: () => void;
  onAuth: () => void;
  onProfile: (p: Profile) => void;
  toast: (s: string) => void;
}) {
  const [post, setPost] = useState<Post | null>(null),
    [comments, setComments] = useState<Comment[]>([]),
    [body, setBody] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [menu, setMenu] = useState(false),
    [report, setReport] = useState(false),
    [reason, setReason] = useState("Spam or misleading content");
  async function load() {
    try {
      const r = await api<{ post: Post; comments: Comment[] }>("/posts/" + id);
      setPost(r.post);
      setComments(r.comments);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  useEffect(() => {
    void load();
  }, [id]);
  async function act(action: string) {
    if (!me) {
      onAuth();
      return;
    }
    try {
      await api("/posts/" + id + "/" + action, send({}));
      await load();
      onChange();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function comment(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!me) {
      onAuth();
      return;
    }
    setBusy(true);
    try {
      await api("/posts/" + id + "/comments", send({ body }));
      setBody("");
      await load();
      onChange();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function share() {
    const url = location.origin + "/?post=" + encodeURIComponent(id);
    try {
      await navigator.clipboard.writeText(url);
      toast("Post link copied");
    } catch {
      setError("Share this link: " + url);
    }
  }
  async function remove() {
    if (!window.confirm("Delete this post? This cannot be undone.")) return;
    try {
      await api("/posts/" + id, { method: "DELETE" });
      onChange();
      onClose();
      toast("Post deleted");
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function block() {
    if (!me) {
      onAuth();
      return;
    }
    if (
      !window.confirm(
        "Block this person? Their posts will be hidden and you will not receive messages from each other.",
      )
    )
      return;
    try {
      await api("/profiles/" + post?.author.id + "/block", send({}));
      onClose();
      onChange();
      toast("Person blocked");
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <Modal
      wide
      title={post?.type === "guide" ? "A little know-how" : "The good stuff"}
      onClose={onClose}
    >
      {!post ? (
        <div className="empty">{error || "Opening post…"}</div>
      ) : (
        <div className={"post-detail " + (post.image ? "has-photo" : "")}>
          {post.image && (
            <div className="detail-photo">
              <img src={post.image} alt={post.title || "Community photo"} />
            </div>
          )}
          <div className="detail-content">
            <div className="detail-author">
              <button
                className="author-button"
                onClick={() => onProfile(post.author)}
              >
                <Avatar person={post.author} />
                <span>
                  <strong>{post.author.name}</strong>
                  <small>
                    @{post.author.handle} · {relativeTime(post.createdAt)}
                  </small>
                </span>
              </button>
              {me?.id !== post.author.id && !post.isExample && (
                <button
                  className="small-button"
                  onClick={async () => {
                    if (!me) {
                      onAuth();
                      return;
                    }
                    try {
                      await api(
                        "/profiles/" + post.author.id + "/follow",
                        send({}),
                      );
                      await load();
                      onChange();
                    } catch (e) {
                      setError((e as Error).message);
                    }
                  }}
                >
                  {post.author.following ? "Following" : "Follow"}
                </button>
              )}
              <div className="menu-wrap">
                <button
                  className="icon-button"
                  aria-label="Post options"
                  onClick={() => setMenu(!menu)}
                >
                  <MoreHorizontal size={20} />
                </button>
                {menu && (
                  <div className="dropdown">
                    {me?.id === post.author.id ? (
                      <button onClick={() => void remove()}>
                        <Trash2 size={16} />
                        Delete post
                      </button>
                    ) : (
                      <>
                        <button
                          onClick={() => {
                            if (!me) {
                              onAuth();
                              return;
                            }
                            setReport(true);
                            setMenu(false);
                          }}
                        >
                          <Flag size={16} />
                          Report post
                        </button>
                        {!post.isExample && (
                          <button onClick={() => void block()}>
                            <UserX size={16} />
                            Block person
                          </button>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
            <div className="post-detail-text">
              <span className="eyebrow">
                {post.type === "guide" && <BookOpen size={14} />}{" "}
                {post.category}
                {post.isExample && " · Example post"}
              </span>
              {post.title && <h2>{post.title}</h2>}
              <p>{post.body}</p>
              {post.location && (
                <span className="post-location">
                  <MapPin size={14} />
                  {post.location}
                </span>
              )}
            </div>
            <div className="detail-actions">
              <button
                className={"action " + (post.liked ? "liked" : "")}
                onClick={() => void act("like")}
                aria-label={post.liked ? "Unlike post" : "Like post"}
              >
                <Heart size={21} fill={post.liked ? "currentColor" : "none"} />
                {post.likes}
              </button>
              <button
                className={"action " + (post.saved ? "saved" : "")}
                onClick={() => void act("save")}
              >
                <Bookmark
                  size={21}
                  fill={post.saved ? "currentColor" : "none"}
                />
                {post.saved ? "Saved" : "Save"}
              </button>
              <button className="action" onClick={() => void share()}>
                <Share2 size={20} />
                Share
              </button>
            </div>
            <div className="comments">
              <h3>
                Conversation <span>{comments.length}</span>
              </h3>
              {comments.length === 0 ? (
                <p className="muted">Be the first to add something.</p>
              ) : (
                comments.map((c) => (
                  <div className="comment" key={c.id}>
                    <Avatar person={c.author} size="small" />
                    <div>
                      <strong>{c.author.name}</strong>
                      <small>{relativeTime(c.createdAt)}</small>
                      <p>{c.body}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <form className="comment-form" onSubmit={comment}>
              <input
                placeholder={
                  me
                    ? "Add to the conversation…"
                    : "Sign in to join the conversation"
                }
                value={body}
                onChange={(e) => setBody(e.target.value)}
                maxLength={2000}
                required
                aria-label="Comment"
              />
              <button
                className="icon-button green"
                disabled={busy || !body.trim()}
                aria-label="Post comment"
              >
                <Send size={18} />
              </button>
            </form>
            {report && (
              <form
                className="report-form"
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    await api("/posts/" + id + "/report", send({ reason }));
                    setReport(false);
                    onChange();
                    onClose();
                    toast("Report submitted. Thank you.");
                  } catch (e) {
                    setError((e as Error).message);
                  }
                }}
              >
                <label>
                  Why are you reporting this post?
                  <select
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  >
                    <option>Spam or misleading content</option>
                    <option>Harassment or hateful content</option>
                    <option>Unsafe or illegal content</option>
                    <option>Privacy or copyright concern</option>
                  </select>
                </label>
                <button className="primary">Submit report</button>
                <button
                  type="button"
                  className="text-button"
                  onClick={() => setReport(false)}
                >
                  Cancel
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
