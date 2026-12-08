import Link from "next/link";
export default function NotFound() {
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
      <p>COMMON</p>
      <h1>This corner is still undiscovered.</h1>
      <p>The page may have moved or the link may be incomplete.</p>
      <Link
        href="/"
        style={{
          display: "inline-block",
          background: "#173e32",
          color: "#fff",
          padding: "14px 24px",
          borderRadius: 30,
          textDecoration: "none",
        }}
      >
        Explore Common
      </Link>
    </main>
  );
}
