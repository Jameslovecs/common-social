# Security

Do not publish credentials, private messages, personal data, or exploit details in public issues.

Use GitHub's private vulnerability reporting feature on this repository when available. If it is unavailable, open an issue requesting a private contact channel without disclosing sensitive details.

## Deployment trust boundary

The deployed application trusts authenticated identity headers injected by Sites. A deployment on a different host MUST strip untrusted identity headers and supply verified identity through its own authentication gateway. Exposing the raw Worker without that boundary is unsafe.

The development sign-in simulator accepts loopback traffic only and is not included in the production authentication flow. API writes require a matching Origin and a signed-in identity. Conversation membership and resource ownership are checked server-side. Database queries use bound parameters. Uploads are bounded and restricted to supported image formats.

Messages are access controlled, not end-to-end encrypted. This public beta has rate limits and report/block tools, but no staffed moderation or automated content filtering. Do not use it for sensitive communications or regulated records.
