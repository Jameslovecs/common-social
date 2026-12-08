export type Profile = {
  id: string;
  name: string;
  handle: string;
  bio: string;
  avatar: string;
  color: string;
  following?: boolean;
};
export type Circle = {
  id: string;
  name: string;
  description: string;
  emoji: string;
  color: string;
  members: number;
  joined: boolean;
};
export type Post = {
  id: string;
  author: Profile;
  type: "photo" | "thought" | "guide";
  title: string;
  body: string;
  image: string;
  category: string;
  location: string;
  circleId: string;
  createdAt: string;
  likes: number;
  comments: number;
  liked: boolean;
  saved: boolean;
  isExample?: boolean;
};
export type Comment = {
  id: string;
  author: Profile;
  body: string;
  createdAt: string;
};
export type Conversation = {
  id: string;
  peer: Profile;
  lastMessage: string;
  updatedAt: string;
};
export type Message = {
  id: string;
  senderId: string;
  body: string;
  createdAt: string;
};
export const categories = [
  "All",
  "Food",
  "Travel",
  "Everyday",
  "Design",
  "Outdoors",
  "Creativity",
  "Wellness",
  "Style",
];
export async function api<T = Record<string, unknown>>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch("/api" + path, {
    ...options,
    headers:
      options.body instanceof FormData
        ? options.headers
        : { "Content-Type": "application/json", ...options.headers },
  });
  const data: any = await response.json();
  if (!response.ok || data.ok === false)
    throw new Error(data.error || "Something went wrong. Please try again.");
  return data as T;
}
export const send = (body: unknown) => ({
  method: "POST",
  body: JSON.stringify(body),
});
export function relativeTime(value: string) {
  const n = Date.now() - new Date(value).getTime();
  if (!Number.isFinite(n)) return "Recently";
  if (n < 60000) return "Just now";
  if (n < 3600000) return Math.floor(n / 60000) + "m";
  if (n < 86400000) return Math.floor(n / 3600000) + "h";
  if (n < 604800000) return Math.floor(n / 86400000) + "d";
  return new Date(value).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}
