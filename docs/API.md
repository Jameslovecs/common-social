# Common API

Same-origin JSON endpoints under `/api`. Success responses include `ok: true`; errors include `error` and an HTTP status. All JSON responses use `Cache-Control: no-store`.

Production identity comes from the Sites authentication gateway. Do not send client-chosen identity headers. All writes require authentication and an Origin header matching the request origin. IDs are opaque strings.

| Method and path             | Purpose                                                                      |
| --------------------------- | ---------------------------------------------------------------------------- |
| GET `/bootstrap`            | Current profile, suggested members, circles, and actual activity counts      |
| GET `/posts`                | Feed; query parameters `feed`, `q`, `category`, `circle`, `author`, `cursor` |
| POST `/posts`               | Publish `{type,title,body,image,category,location,circleId}`                 |
| GET `/posts/:id`            | Post details and comments                                                    |
| DELETE `/posts/:id`         | Delete your post and its unused owned media                                  |
| POST `/posts/:id/like`      | Toggle like; returns authoritative `active`                                  |
| POST `/posts/:id/save`      | Toggle save; returns authoritative `active`                                  |
| POST `/posts/:id/comments`  | Add `{body}`                                                                 |
| POST `/posts/:id/report`    | Submit `{reason}` and hide the post from your feed                           |
| PUT `/profile`              | Update `{name,handle,bio}`                                                   |
| POST `/profiles/:id/follow` | Toggle following                                                             |
| POST `/profiles/:id/block`  | Toggle blocking; prevents messages in either direction                       |
| GET `/blocks`               | Your blocked profiles                                                        |
| POST `/circles/:id/join`    | Toggle circle membership                                                     |
| GET `/conversations`        | Your conversations                                                           |
| POST `/conversations`       | Start or reuse a conversation with `{userId}`                                |
| GET `/conversations/:id`    | Participant-only message history                                             |
| POST `/conversations/:id`   | Send `{body}`                                                                |
| POST `/upload`              | Multipart image in field `file`; returns relative media `url`                |
| GET `/media/:id`            | Public image bytes                                                           |
| DELETE `/media/:id`         | Delete your unused upload; referenced media returns 409                      |
| GET `/account/export`       | Export your account records as JSON                                          |
| DELETE `/account`           | Delete your account content, uploads, and conversations                      |

`feed` is `discover`, `pulse`, `following`, or `saved`. Following and saved feeds require authentication. Feed pages return `posts`, `hasMore`, and numeric `nextCursor`; pass `nextCursor` back as `cursor` to continue. Cursor pages use offsets, so new posts inserted during pagination can shift later results. The initial page may include clearly labeled example posts.

Post types are `photo`, `thought`, or `guide`. Use canonical categories returned by `/bootstrap`. A photo post requires an image; a guide requires a title. Text limits: thought 1,000; other post body 10,000; title 140; comment 2,000; direct message 4,000; location 80; display name 50; handle 24; bio 240 characters.

Uploads support JPEG, PNG, WebP, and GIF, at most 5 MB each and 100 stored uploads per account. MIME and file signatures must match. Media attached to a new post must be owned by its author, except permitted Unsplash example URLs. Uploaded images are public by URL and are not automatically stripped of metadata. Browser/proxy caches can retain previously fetched images after deletion.

All writes are limited to 60 per account per minute. Additional limits apply: 6 posts, 15 comments, 30 messages, and 5 uploads per minute. These are fixed minute windows. Public read access is not a general-purpose API service and has no uptime guarantee.

A post detail returns up to 200 comments; a conversation returns the latest 200 messages. The suggested-member list returns up to 40 profiles and the conversation list up to 100 conversations. These bounds protect the early release; history pagination beyond those limits is not implemented yet.

Messages are participant-authorized but not end-to-end encrypted. Deleting an account removes conversations involving that account, including messages from the other participant. Signing in again creates an empty profile. Account export includes records, not a ZIP of uploaded image files.
