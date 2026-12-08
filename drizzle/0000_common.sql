CREATE TABLE profiles (id TEXT PRIMARY KEY, name TEXT NOT NULL, handle TEXT NOT NULL UNIQUE, bio TEXT NOT NULL DEFAULT '', avatar TEXT NOT NULL DEFAULT '', color TEXT NOT NULL, created_at TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE posts (id TEXT PRIMARY KEY, author_id TEXT NOT NULL REFERENCES profiles(id), type TEXT NOT NULL CHECK(type IN ('photo','thought','guide')), title TEXT NOT NULL DEFAULT '', body TEXT NOT NULL, image TEXT NOT NULL DEFAULT '', category TEXT NOT NULL, location TEXT NOT NULL DEFAULT '', circle_id TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL);
--> statement-breakpoint
CREATE INDEX posts_created ON posts(created_at DESC);
--> statement-breakpoint
CREATE INDEX posts_author ON posts(author_id, created_at DESC);
--> statement-breakpoint
CREATE TABLE likes (user_id TEXT NOT NULL REFERENCES profiles(id), post_id TEXT NOT NULL, PRIMARY KEY(user_id,post_id));
--> statement-breakpoint
CREATE TABLE saves (user_id TEXT NOT NULL REFERENCES profiles(id), post_id TEXT NOT NULL, PRIMARY KEY(user_id,post_id));
--> statement-breakpoint
CREATE TABLE comments (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES profiles(id), post_id TEXT NOT NULL, body TEXT NOT NULL, created_at TEXT NOT NULL);
--> statement-breakpoint
CREATE INDEX comments_post ON comments(post_id,created_at);
--> statement-breakpoint
CREATE TABLE follows (user_id TEXT NOT NULL REFERENCES profiles(id), target_id TEXT NOT NULL, PRIMARY KEY(user_id,target_id));
--> statement-breakpoint
CREATE TABLE memberships (user_id TEXT NOT NULL REFERENCES profiles(id), circle_id TEXT NOT NULL, PRIMARY KEY(user_id,circle_id));
--> statement-breakpoint
CREATE TABLE conversations (id TEXT PRIMARY KEY, user_a TEXT NOT NULL REFERENCES profiles(id), user_b TEXT NOT NULL REFERENCES profiles(id), created_at TEXT NOT NULL, UNIQUE(user_a,user_b));
--> statement-breakpoint
CREATE TABLE messages (id TEXT PRIMARY KEY, conversation_id TEXT NOT NULL REFERENCES conversations(id), sender_id TEXT NOT NULL REFERENCES profiles(id), body TEXT NOT NULL, created_at TEXT NOT NULL);
--> statement-breakpoint
CREATE INDEX messages_conversation ON messages(conversation_id,created_at);
--> statement-breakpoint
CREATE TABLE blocks (user_id TEXT NOT NULL REFERENCES profiles(id), target_id TEXT NOT NULL, PRIMARY KEY(user_id,target_id));
--> statement-breakpoint
CREATE TABLE reports (user_id TEXT NOT NULL REFERENCES profiles(id), post_id TEXT NOT NULL, reason TEXT NOT NULL, created_at TEXT NOT NULL, PRIMARY KEY(user_id,post_id));
--> statement-breakpoint
CREATE TABLE uploads (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES profiles(id), mime TEXT NOT NULL, created_at TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE rate_limits (key TEXT PRIMARY KEY, count INTEGER NOT NULL, expires_at INTEGER NOT NULL);
