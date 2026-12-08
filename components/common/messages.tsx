"use client";
import { useEffect, useState, useRef, type FormEvent } from "react";
import { Send, Plus, MessageCircle, ChevronLeft } from "lucide-react";
import {
  api,
  send,
  relativeTime,
  type Profile,
  type Conversation,
  type Message,
} from "./types";
import { Avatar, Empty, Modal } from "./ui";
export function Messages({
  me,
  profiles,
  onAuth,
  initialPeer,
}: {
  me: Profile | null;
  profiles: Profile[];
  onAuth: () => void;
  initialPeer?: Profile | null;
}) {
  const [conversations, setConversations] = useState<Conversation[]>([]),
    [selected, setSelected] = useState(""),
    [peer, setPeer] = useState<Profile | null>(null),
    [messages, setMessages] = useState<Message[]>([]),
    [body, setBody] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [newChat, setNewChat] = useState(false),
    [query, setQuery] = useState("");
  const activeId = useRef("");
  const messagePane = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (messagePane.current)
      messagePane.current.scrollTop = messagePane.current.scrollHeight;
  }, [messages.length, selected]);
  function choose(id: string, p: Profile) {
    activeId.current = id;
    setSelected(id);
    setPeer(p);
    setMessages([]);
    setBody("");
    setError("");
  }
  async function load() {
    if (!me) return;
    try {
      const r = await api<{ conversations: Conversation[] }>("/conversations");
      setConversations(r.conversations);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function loadMessages(id: string) {
    try {
      const r = await api<{ messages: Message[]; peer: Profile }>(
        "/conversations/" + id,
      );
      if (activeId.current !== id) return;
      setMessages(r.messages);
      setPeer(r.peer);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }
  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), 10000);
    return () => clearInterval(timer);
  }, [me?.id]);
  useEffect(() => {
    if (!selected) return;
    void loadMessages(selected);
    const timer = setInterval(() => void loadMessages(selected), 4000);
    return () => clearInterval(timer);
  }, [selected]);
  async function start(p: Profile) {
    if (!me) {
      onAuth();
      return;
    }
    try {
      const r = await api<{ id: string }>(
        "/conversations",
        send({ userId: p.id }),
      );
      choose(r.id, p);
      setNewChat(false);
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  useEffect(() => {
    if (initialPeer) void start(initialPeer);
  }, [initialPeer?.id]);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    const sentTo = selected;
    setBusy(true);
    try {
      await api("/conversations/" + sentTo, send({ body }));
      if (activeId.current === sentTo) setBody("");
      await loadMessages(sentTo);
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (!me)
    return (
      <Empty
        title="Make a real connection."
        body="A private space to trade recommendations and keep the conversation going."
        action={
          <button className="primary" onClick={onAuth}>
            Sign in to message
          </button>
        }
      />
    );
  const people = profiles.filter(
    (p) =>
      p.id !== me.id &&
      !p.id.startsWith("example-") &&
      (p.name + " " + p.handle).toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <>
      <div className={"inbox " + (selected ? "chat-open" : "")}>
        <div className="inbox-list">
          <div className="inbox-heading">
            <h3>Your conversations</h3>
            <button
              className="icon-button"
              aria-label="New conversation"
              onClick={() => setNewChat(true)}
            >
              <Plus size={20} />
            </button>
          </div>
          {conversations.length === 0 ? (
            <div className="inbox-empty">
              <MessageCircle size={28} />
              <p>Say hello to someone new.</p>
              <button className="text-button" onClick={() => setNewChat(true)}>
                Start a conversation
              </button>
            </div>
          ) : (
            conversations.map((c) => (
              <button
                className={
                  "conversation " + (selected === c.id ? "selected" : "")
                }
                onClick={() => {
                  choose(c.id, c.peer);
                }}
                key={c.id}
              >
                <Avatar person={c.peer} />
                <span>
                  <strong>{c.peer.name}</strong>
                  <small>{c.lastMessage || "Start the conversation"}</small>
                </span>
                <time>{relativeTime(c.updatedAt)}</time>
              </button>
            ))
          )}
        </div>
        <div className="chat">
          {selected && peer ? (
            <>
              <div className="chat-heading">
                <button
                  className="icon-button mobile-only"
                  aria-label="Back to conversations"
                  onClick={() => {
                    activeId.current = "";
                    setSelected("");
                    setMessages([]);
                  }}
                >
                  <ChevronLeft size={20} />
                </button>
                <Avatar person={peer} />
                <span>
                  <strong>{peer.name}</strong>
                  <small>@{peer.handle}</small>
                </span>
              </div>
              <div className="chat-messages" ref={messagePane}>
                {messages.length === 0 && (
                  <Empty
                    title={"Say hello to " + peer.name.split(" ")[0]}
                    body="A thoughtful message can be the start of something good."
                  />
                )}
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={
                      "message " + (m.senderId === me.id ? "mine" : "")
                    }
                  >
                    <p>{m.body}</p>
                    <time>{relativeTime(m.createdAt)}</time>
                  </div>
                ))}
              </div>
              <form className="message-form" onSubmit={submit}>
                <input
                  placeholder="Write a message…"
                  aria-label="Message"
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  maxLength={4000}
                  required
                />
                <button
                  className="primary icon-button"
                  disabled={busy || !body.trim()}
                  aria-label="Send message"
                >
                  <Send size={20} />
                </button>
              </form>
              <p className="chat-privacy">
                Private to participants. Messages are not end-to-end encrypted.
              </p>
            </>
          ) : (
            <Empty
              title="Good conversations live here."
              body="Choose a conversation, or make a new connection."
              action={
                <button className="primary" onClick={() => setNewChat(true)}>
                  New message
                </button>
              }
            />
          )}
        </div>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {newChat && (
        <Modal title="Start a conversation" onClose={() => setNewChat(false)}>
          <div className="people-picker">
            <input
              aria-label="Find a person"
              placeholder="Find a person by name or handle"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {people.length === 0 ? (
              <Empty
                title="Room for your people"
                body="As real members join Common, you can find them here. Share the site with a friend to get started."
              />
            ) : (
              people.map((p) => (
                <button
                  className="person-row"
                  onClick={() => void start(p)}
                  key={p.id}
                >
                  <Avatar person={p} />
                  <span>
                    <strong>{p.name}</strong>
                    <small>@{p.handle}</small>
                  </span>
                  <MessageCircle size={18} />
                </button>
              ))
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
