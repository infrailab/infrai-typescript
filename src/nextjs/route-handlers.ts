/**
 * Next.js App Router route handler helpers.
 *
 *   // app/api/chat/route.ts
 *   import { createInfraiRoute } from "@infrai/sdk/nextjs";
 *   export const POST = createInfraiRoute(async (req, client) => {
 *     const { prompt } = await req.json();
 *     const r = await client.ai.chat({ messages: prompt });
 *     return Response.json(r);
 *   });
 */
import { getServerClient } from "./server-actions.js";
import { InfraiError } from "../errors/index.js";
import type { InfraiClient } from "../client.js";

export type InfraiRouteHandler = (
  req: Request,
  client: InfraiClient,
) => Promise<Response> | Response;

export function createInfraiRoute(
  handler: InfraiRouteHandler,
): (req: Request) => Promise<Response> {
  return async (req: Request): Promise<Response> => {
    const client = getServerClient();
    try {
      return await handler(req, client);
    } catch (e) {
      if (e instanceof InfraiError) {
        return Response.json(
          {
            error: {
              code: e.code,
              message: e.message,
              request_id: e.requestId,
              trace_id: e.traceId,
              docs_url: e.docsUrl,
            },
          },
          { status: e.httpStatus },
        );
      }
      const msg = e instanceof Error ? e.message : String(e);
      return Response.json(
        { error: { code: "INTERNAL_ERROR", message: msg } },
        { status: 500 },
      );
    }
  };
}
