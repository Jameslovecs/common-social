# Common

A working English-language social web app for sharing photos, quick thoughts, and useful guides; discovering interest circles; saving finds; and having private conversations.

- Public app: https://common-social-james.jamesbonds520.chatgpt.site
- Source: https://github.com/Jameslovecs/common-social
- Stack: React 19, Vinext, TypeScript, Cloudflare Workers, D1 (SQL), and R2 (images).
- Hosting: ChatGPT Sites. Browsing is public; posting and messaging use Sign in with ChatGPT.

## What it does

Discover visual posts, search content, filter by category, switch to short-form Pulse posts, follow members, join circles, save posts, comment, and exchange direct messages. Search and saved collections include older content through paginated results. Profiles and social activity are stored in the shared server database. Uploads are stored in object storage. JPEG, PNG, WebP, and GIF images are supported up to 5 MB each, with a 100-photo limit per account in this early release.

The initial feed includes clearly labeled **Example** posts so an empty community can still demonstrate the product. Example authors are not real members, and example content is not evidence of live community activity. You cannot send messages to example authors.

## Run locally

Use Node.js 22.13 or newer and npm. This repository contains no application API keys.

```sh
npm ci
npm run build
```

Apply the SQL files in `drizzle/` to the local D1 binding in filename order before using data features. Local and hosted databases are separate. For each migration:

```sh
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_common.sql
```

Use the actual migration filename if it differs from the example above. Then start the application:

```sh
npm run dev
```

Open the local URL printed by the dev server. Open `/signin-with-chatgpt?return_to=/` on the local preview to simulate the development account `seedy@sites.test`. Local sign-in simulation is available only on loopback, using the development authentication helper. Production uses the hosting platform's authentication; it never accepts client-supplied user identities.

## Checks

```sh
npx tsc --noEmit
node --experimental-strip-types --test tests/integration.mjs
npm run build
```

Integration tests use an isolated Miniflare D1 database and R2 bucket. They do not access the live site's data. The test suite covers authorization, separate users, shared posts, comments, reactions, private messages, validation, blocking, image ownership, account export/deletion, pagination, and server rate limits.

API routes, input limits, and ownership rules are documented in [docs/API.md](docs/API.md).

## Deployment and ownership

`.openai/hosting.json` declares the existing Site identifier and the `DB`/`BUCKET` storage bindings. The Sites build integration packages the Worker, browser assets, hosting manifest, and database migrations. Deploy using the Sites source synchronization, version save, and deployment tools; schema migrations are applied by the platform.

For a fork, register a new Site and replace the project identifier with the returned value. Do not publish a fork against this project's identity. The source is portable, but another deployment must supply equivalent D1/R2 bindings and a trusted authentication gateway. Simply forwarding arbitrary identity headers from the internet is unsafe.

No paid services, paid API integrations, or custom domain purchase are required by the application. Hosting remains subject to the provider's account eligibility, quotas, and terms; this is not a promise of unlimited free traffic. Ask the owner before enabling paid resources or upgrading a plan.

Never commit `.env` files, `.dev.vars`, authentication tokens, database exports, uploaded personal images, or runtime state. Local runtime folders and secrets are ignored by Git. Use platform secret settings for future server credentials, and never embed secrets in client code or the hosting manifest.

## Privacy and release limits

Posts, profiles, circles, and uploaded post images are public. Direct messages are restricted by server-side participant checks, but are **not end-to-end encrypted**; the service operator can access the database. Do not use this initial release to share sensitive information.

This is an early community release, not feature parity with Instagram, X, Xiaohongshu, or WeChat. It does not include video processing, calls, payments, ads, native mobile apps, algorithmic personalization, push notifications, large-scale automated moderation, or an operational moderation team. Messaging refreshes periodically rather than using a permanent realtime connection. This beta displays up to 200 messages per conversation, 200 comments per post, 100 conversations in the inbox, and the 40 most recently joined members in the new-message picker. Those lists do not yet provide historical pagination; post feeds do. Reports are stored for operator review and hide the reported post from your feed; they do not imply instant moderation or removal. Blocking prevents direct contact and hides the blocked member’s content for signed-in viewers.

Account export is available through `/api/account/export`. Deleting your account removes your posts, uploads, interactions, and conversations, including both participants’ messages in those conversations. Signing in again creates an empty profile.

External example photos are loaded from Unsplash. The third-party host receives normal browser image requests. Real uploaded images are served from this application's storage. Image metadata is not stripped; remove sensitive location metadata before uploading.
