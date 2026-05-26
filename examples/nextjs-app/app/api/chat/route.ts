/**
 * app/api/chat/route.ts
 *
 * Route handler that proxies a single chat completion. Uses the
 * server-side InfraiClient singleton so the secret key never leaks
 * to the browser.
 */
import { createInfraiRoute } from "@infrai/sdk/nextjs";

export const POST = createInfraiRoute(async (req, client) => {
  const { prompt } = (await req.json()) as { prompt: string };
  const r = await client.ai.chat({ messages: prompt, quality: "high" });
  return Response.json(r);
});
