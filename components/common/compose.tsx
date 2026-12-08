"use client";
import { useState, useRef, useEffect, type FormEvent } from "react";
import {
  ImagePlus,
  MessageCircle,
  BookOpen,
  Upload,
  MapPin,
  LoaderCircle,
  X,
} from "lucide-react";
import { api, send, categories, type Circle } from "./types";
import { Modal } from "./ui";
export function Compose({
  circles,
  onClose,
  onCreated,
  initialType = "photo",
}: {
  circles: Circle[];
  onClose: () => void;
  onCreated: () => void;
  initialType?: "photo" | "thought" | "guide";
}) {
  const [type, setType] = useState<"photo" | "thought" | "guide">(initialType),
    [title, setTitle] = useState(""),
    [body, setBody] = useState(""),
    [category, setCategory] = useState("Everyday"),
    [location, setLocation] = useState(""),
    [circleId, setCircleId] = useState(""),
    [image, setImage] = useState(""),
    [busy, setBusy] = useState(false),
    [uploading, setUploading] = useState(false),
    [error, setError] = useState("");
  const pending = useRef("");
  const published = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (pending.current && !published.current)
        void api(pending.current.replace("/api", ""), {
          method: "DELETE",
        }).catch(() => {});
    };
  }, []);
  async function discard() {
    const old = pending.current;
    pending.current = "";
    setImage("");
    if (old)
      await api(old.replace("/api", ""), { method: "DELETE" }).catch(() => {});
  }
  async function upload(file: File) {
    setError("");
    if (file.size > 5 * 1024 * 1024) {
      setError("Please choose an image under 5 MB.");
      return;
    }
    setUploading(true);
    try {
      const data = new FormData();
      data.append("file", file);
      const r = await api<{ url: string }>("/upload", {
        method: "POST",
        body: data,
      });
      if (!mounted.current) {
        void api(r.url.replace("/api", ""), { method: "DELETE" }).catch(
          () => {},
        );
        return;
      }
      pending.current = r.url;
      setImage(r.url);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setUploading(false);
    }
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await api(
        "/posts",
        send({ type, title, body, image, category, location, circleId }),
      );
      published.current = true;
      onCreated();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title="Share something good"
      onClose={() => {
        if (busy) {
          setError("Please wait for your post to finish publishing.");
          return;
        }
        onClose();
      }}
    >
      <form onSubmit={submit} className="compose-form">
        <div className="compose-types">
          {(
            [
              { id: "photo", label: "Photo", Icon: ImagePlus },
              { id: "thought", label: "Thought", Icon: MessageCircle },
              { id: "guide", label: "Guide", Icon: BookOpen },
            ] as const
          ).map((t) => (
            <button
              type="button"
              disabled={busy || uploading}
              key={t.id}
              className={type === t.id ? "selected" : ""}
              onClick={() => {
                setType(t.id);
                if (t.id === "thought") void discard();
              }}
            >
              <t.Icon size={18} />
              {t.label}
            </button>
          ))}
        </div>
        {type !== "thought" && (
          <div className="upload-zone">
            {image ? (
              <div className="upload-preview">
                <img src={image} alt="Your upload" />
                <button
                  type="button"
                  aria-label="Remove image"
                  disabled={busy || uploading}
                  className="icon-button"
                  onClick={() => void discard()}
                >
                  <X size={18} />
                </button>
              </div>
            ) : (
              <label className="upload-label">
                {uploading ? (
                  <LoaderCircle className="spin" />
                ) : (
                  <Upload size={27} />
                )}
                <strong>
                  {uploading ? "Uploading your photo…" : "Add a photo"}
                </strong>
                <span>JPEG, PNG, WebP or GIF · up to 5 MB</span>
                <input
                  disabled={uploading}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void upload(f);
                  }}
                />
              </label>
            )}
          </div>
        )}
        {type !== "thought" && (
          <label>
            Give it a title
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={140}
              placeholder={
                type === "guide"
                  ? "Your guide to something worth knowing"
                  : "What makes this worth sharing?"
              }
              required
            />
          </label>
        )}
        <label>
          {type === "thought" ? "What’s on your mind?" : "Tell the story"}
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={type === "thought" ? 6 : 4}
            maxLength={type === "thought" ? 1000 : 10000}
            placeholder={
              type === "thought"
                ? "An observation, a question, a small win…"
                : "The details, the tips, the things you wish you knew."
            }
            required
          />
          <span className="field-hint">
            {body.length.toLocaleString()} /{" "}
            {type === "thought" ? "1,000" : "10,000"}
          </span>
        </label>
        <div className="form-grid">
          <label>
            Topic
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {categories.slice(1).map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label>
            Circle <span className="muted">(optional)</span>
            <select
              value={circleId}
              onChange={(e) => setCircleId(e.target.value)}
            >
              <option value="">Everyone</option>
              {circles.map((c) => (
                <option value={c.id} key={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="location-input">
          <MapPin size={17} />
          <input
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            maxLength={80}
            placeholder="Add a place (optional)"
          />
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="compose-bottom">
          <span>Your post will be public.</span>
          <button
            className="primary"
            disabled={
              busy || uploading || !body.trim() || (type === "photo" && !image)
            }
          >
            {busy ? "Publishing…" : "Publish post"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
