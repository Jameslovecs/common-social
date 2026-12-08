import Link from "next/link";
export const metadata = { title: "About & community guidelines — Common" };
export default function About() {
  return (
    <main
      style={{
        maxWidth: 780,
        margin: "0 auto",
        padding: "48px 24px 80px",
        fontFamily: "Arial, sans-serif",
        color: "#173e32",
        lineHeight: 1.75,
        fontSize: 17,
      }}
    >
      <Link
        href="/"
        style={{ color: "inherit", fontWeight: 800, fontSize: 28 }}
      >
        common.
      </Link>
      <p style={{ fontSize: 14, marginTop: 48, letterSpacing: 2 }}>
        LIFE, SHARED.
      </p>
      <h1 style={{ fontSize: 48, lineHeight: 1.1, letterSpacing: -2 }}>
        A little more in common.
      </h1>
      <p>
        Common is an independent early-stage community for everyday inspiration,
        useful guides, quick thoughts, and real conversations. It combines
        visual discovery with interest circles and private messaging.
      </p>
      <h2>How to get started</h2>
      <ol>
        <li>Explore Discover and search for a topic, place, or person.</li>
        <li>
          Sign in with ChatGPT, choose a display name, and make your profile
          your own.
        </li>
        <li>
          Share a photo, write a thought, or publish a practical guide. Add a
          category or circle to help people find it.
        </li>
        <li>
          Save useful posts, join a circle, follow people, and start a
          conversation with another member.
        </li>
      </ol>
      <h2>An honest starting point</h2>
      <p>
        Common is a public beta. Posts marked “Example” are illustrative starter
        content, not activity from real members. Example authors cannot receive
        messages. Counts reflect activity stored in this app, not invented
        popularity. New public posts become visible to other visitors.
      </p>
      <h2 id="privacy">Your privacy</h2>
      <p>
        Browsing is public. Posting, saving, joining circles, and messaging
        require sign-in. The hosting platform handles authentication; Common
        never receives your password. We store your site-specific account
        identifier, profile, content, interactions, and conversations in the
        hosted database. Uploaded images are stored in object storage.
      </p>
      <p>
        Your display name, handle, bio, posts, and comments are public. Choose a
        nickname if you prefer. Do not put your address, phone number, or other
        sensitive information in public posts. Photos are public by URL; do not
        upload sensitive documents. Uploaded images may contain metadata from
        your device.
      </p>
      <p>
        Private conversations are accessible through the app only to the
        participants. They are <strong>not end-to-end encrypted</strong>, and
        hosting operators may have technical access to stored data. Do not use
        this beta for highly sensitive communications. No advertising tracker or
        analytics SDK is included. Example photos load from Unsplash, which
        receives the usual browser request information.
      </p>
      <h2>Your controls</h2>
      <p>
        You can edit your profile, delete your own posts, remove saves, unfollow
        members, and leave circles. Blocking a member hides their posts and
        prevents direct messaging between you. Reporting sends the post ID and
        reason to the app’s review queue; reporting does not guarantee an
        immediate review or removal. Account data controls are available from
        your profile.
      </p>
      <h2 id="guidelines">Community guidelines</h2>
      <ul>
        <li>
          Be kind and specific. Disagreement is welcome; harassment and threats
          are not.
        </li>
        <li>
          Share content you have the right to publish. Credit original creators.
        </li>
        <li>
          Do not post private information, scams, illegal content, or sexual
          content involving minors.
        </li>
        <li>
          Keep advice honest. Disclose sponsorships and distinguish firsthand
          experience from opinion.
        </li>
        <li>
          No spam or impersonation. Use the report and block controls when
          needed.
        </li>
      </ul>
      <h2>What the beta does not include</h2>
      <p>
        Common currently focuses on posts, guides, circles, and one-to-one text
        conversations. It does not include video calls, payments, disappearing
        stories, end-to-end encryption, push notifications, or a staffed
        moderation service. Content is not automatically fact-checked. Service
        availability and storage depend on the hosting platform’s limits.
      </p>
      <h2>Open source</h2>
      <p>
        Source code and setup instructions are available on{" "}
        <a
          href="https://github.com/Jameslovecs/common-social"
          target="_blank"
          rel="noreferrer"
          style={{ color: "inherit" }}
        >
          GitHub
        </a>
        . For general bug reports, use the repository’s Issues page. Never post
        account credentials, private conversations, or other sensitive data in a
        public issue.
      </p>
      <Link
        href="/"
        style={{
          display: "inline-block",
          marginTop: 24,
          padding: "12px 22px",
          background: "#173e32",
          color: "white",
          borderRadius: 99,
          textDecoration: "none",
        }}
      >
        Back to Common
      </Link>
    </main>
  );
}
