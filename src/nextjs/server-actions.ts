/**
 * Next.js Server Action wrappers.
 *
 * Inject an `InfraiClient` keyed by `process.env.INFRAI_API_KEY` (or any
 * env name you choose) and run a handler in the safety of a server-only
 * context.
 *
 *   // app/actions/chat.ts
 *   'use server';
 *   import { createInfraiAction } from "@infrai/sdk/nextjs";
 *   export const chatAction = createInfraiAction(async (client, { prompt }: { prompt: string }) => {
 *     return client.ai.chat({ messages: prompt });
 *   });
 */
import { InfraiClient, type InfraiClientOptions } from "../client.js";

let _client: InfraiClient | null = null;

export function getServerClient(opts?: Partial<InfraiClientOptions>): InfraiClient {
  if (_client) return _client;
  const apiKey = opts?.apiKey ?? process.env["INFRAI_API_KEY"];
  if (!apiKey) {
    throw new Error(
      "@infrai/sdk/nextjs: INFRAI_API_KEY env var missing. Set in .env.local or pass `apiKey` explicitly.",
    );
  }
  _client = new InfraiClient({
    ...opts,
    apiKey,
  } as InfraiClientOptions);
  return _client;
}

/** Reset the cached server client. Useful for tests / hot-reload. */
export function _resetServerClient(): void {
  _client = null;
}

export type InfraiAction<I, O> = (input: I) => Promise<O>;

/** Wrap a function so the first arg is an InfraiClient (server-side singleton). */
export function createInfraiAction<I, O>(
  fn: (client: InfraiClient, input: I) => Promise<O>,
): InfraiAction<I, O> {
  return async (input: I): Promise<O> => fn(getServerClient(), input);
}
