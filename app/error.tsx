"use client";
export default function ErrorPage({
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  return (
    <main
      style={{
        maxWidth: 560,
        margin: "15vh auto",
        padding: 24,
        fontFamily: "Arial,sans-serif",
        color: "#173e32",
      }}
    >
      <h1>Let’s try that again.</h1>
      <p>
        Common couldn’t load this page. Please retry, or return to Discover.
      </p>
      <button
        onClick={reset}
        style={{
          border: 0,
          borderRadius: 30,
          padding: "14px 24px",
          background: "#173e32",
          color: "#fff",
          fontSize: 16,
          cursor: "pointer",
        }}
      >
        Try again
      </button>
      <p>
        <a href="/" style={{ color: "inherit" }}>
          Back to Discover
        </a>
      </p>
    </main>
  );
}
