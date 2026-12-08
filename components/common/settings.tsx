"use client";
import { useEffect, useState, type FormEvent } from "react";
import { Download, LogOut, Trash2 } from "lucide-react";
import { api, send, type Profile } from "./types";
import { Modal, Avatar } from "./ui";
export function Settings({
  me,
  onClose,
  onSaved,
  toast,
}: {
  me: Profile;
  onClose: () => void;
  onSaved: () => void;
  toast: (s: string) => void;
}) {
  const [name, setName] = useState(me.name),
    [handle, setHandle] = useState(me.handle),
    [bio, setBio] = useState(me.bio || ""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [blocks, setBlocks] = useState<Profile[]>([]);
  useEffect(() => {
    api<{ profiles: Profile[] }>("/blocks")
      .then((r) => setBlocks(r.profiles))
      .catch(() => {});
  }, []);
  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await api("/profile", {
        method: "PUT",
        body: JSON.stringify({ name, handle, bio }),
      });
      onSaved();
      toast("Profile updated");
      onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function exportAccount() {
    try {
      const data = await api("/account/export");
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
      );
      const a = document.createElement("a");
      a.href = url;
      a.download = "common-account.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function deleteAccount() {
    if (
      !window.confirm(
        "Permanently delete your Common profile, posts, saves, and messages? This cannot be undone.",
      )
    )
      return;
    try {
      await api("/account", { method: "DELETE" });
      window.top!.location.href = "/signout-with-chatgpt?return_to=/";
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <Modal title="Make yourself at home" onClose={onClose}>
      <form className="settings-form" onSubmit={save}>
        <Avatar person={{ ...me, name }} size="large" />
        <label>
          Display name
          <input
            required
            maxLength={50}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label>
          Username
          <input
            required
            pattern="[a-z0-9][a-z0-9_.]{2,23}"
            maxLength={24}
            value={handle}
            onChange={(e) => setHandle(e.target.value.toLowerCase())}
          />
          <span className="field-hint">
            3–24 characters. Lowercase letters, numbers, dots, underscores.
          </span>
        </label>
        <label>
          A little about you
          <textarea
            maxLength={240}
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Your interests, your city, your thing."
          />
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="primary full" disabled={busy}>
          {busy ? "Saving…" : "Save profile"}
        </button>
      </form>
      <div className="account-settings">
        <h3>Your account</h3>
        <button onClick={() => void exportAccount()}>
          <Download size={18} />
          Export my data
        </button>
        <a href="/signout-with-chatgpt?return_to=/" target="_top">
          <LogOut size={18} />
          Sign out
        </a>
        {blocks.length > 0 && (
          <>
            <h3>Blocked people</h3>
            {blocks.map((p) => (
              <div className="blocked-row" key={p.id}>
                <span>{p.name}</span>
                <button
                  onClick={async () => {
                    try {
                      await api("/profiles/" + p.id + "/block", send({}));
                      setBlocks(blocks.filter((b) => b.id !== p.id));
                      onSaved();
                    } catch (e) {
                      setError((e as Error).message);
                    }
                  }}
                >
                  Unblock
                </button>
              </div>
            ))}
          </>
        )}
        <button className="danger" onClick={() => void deleteAccount()}>
          <Trash2 size={18} />
          Delete my account
        </button>
      </div>
    </Modal>
  );
}
