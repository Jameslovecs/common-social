"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { X, Sparkles } from "lucide-react";
import type { Profile } from "./types";
export function Avatar({
  person,
  size = "",
}: {
  person: Profile;
  size?: string;
}) {
  return (
    <span
      className={"avatar " + size}
      style={{ background: person.color || "#e6eddc" }}
    >
      {person.avatar ? (
        <img src={person.avatar} alt="" />
      ) : (
        person.name
          ?.split(" ")
          .map((n) => n[0])
          .slice(0, 2)
          .join("")
      )}
    </span>
  );
}
export function Logo() {
  return (
    <span className="wordmark">
      <span className="logo-mark" />
      common<span className="logo-dot">.</span>
    </span>
  );
}
export function Modal({
  title,
  children,
  onClose,
  wide = false,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    el?.showModal();
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = old;
    };
  }, []);
  return (
    <dialog
      className={"modal " + (wide ? "wide" : "")}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      aria-label={title}
    >
      <div className="modal-inner">
        <div className="modal-header">
          <h2>{title}</h2>
          <button
            className="icon-button"
            onClick={onClose}
            aria-label="Close dialog"
          >
            <X size={21} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Empty({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <span className="empty-icon">
        <Sparkles size={26} />
      </span>
      <h3>{title}</h3>
      <p>{body}</p>
      {action}
    </div>
  );
}
export function SignIn({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="A little more you." onClose={onClose}>
      <div className="signin-content">
        <span className="signin-art">✳</span>
        <h3>Good things start with a hello.</h3>
        <p>
          Join Common to share your finds, save ideas, and connect with your
          people. Your public profile uses a nickname.
        </p>
        <a
          className="primary full"
          href="/signin-with-chatgpt?return_to=/"
          target="_top"
        >
          Continue with ChatGPT
        </a>
        <p className="fine-print">
          By joining, you agree to our{" "}
          <a href="/about">community guidelines and privacy information</a>.
        </p>
      </div>
    </Modal>
  );
}
