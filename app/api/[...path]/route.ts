import { env } from "cloudflare:workers";
import { handler } from "../../../lib/server.ts";
export const dynamic = "force-dynamic";
export const GET = (request: Request) =>
  handler(request, env as Cloudflare.Env);
export const POST = GET;
export const PUT = GET;
export const DELETE = GET;
