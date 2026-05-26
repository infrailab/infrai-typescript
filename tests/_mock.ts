/** Shared mock fetch + transport helpers for tests. */
import { vi } from "vitest";
import { InfraiClient } from "../src/index.js";

export interface MockCall {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string | undefined;
}

export interface MockResponse {
  status?: number;
  json?: unknown;
  text?: string;
  headers?: Record<string, string>;
}

export function makeMockFetch(responses: MockResponse[] = []): {
  fetch: typeof fetch;
  calls: MockCall[];
  queue: MockResponse[];
} {
  const calls: MockCall[] = [];
  const queue = [...responses];
  const f = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input.toString();
    const headers: Record<string, string> = {};
    const hdr = init?.headers ?? {};
    const setH = (k: string, v: string) => { headers[k.toLowerCase()] = v; };
    if (hdr instanceof Headers) {
      hdr.forEach((v, k) => setH(k, v));
    } else if (Array.isArray(hdr)) {
      for (const [k, v] of hdr) setH(k, v);
    } else {
      for (const [k, v] of Object.entries(hdr as Record<string, string>)) setH(k, v);
    }
    let bodyStr: string | undefined;
    if (init?.body) {
      if (typeof init.body === "string") bodyStr = init.body;
      else if (init.body instanceof Uint8Array) bodyStr = new TextDecoder().decode(init.body);
      else bodyStr = String(init.body);
    }
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers,
      body: bodyStr,
    });
    const next = queue.shift() ?? { status: 200, json: {} };
    const status = next.status ?? 200;
    const text = next.text ?? (next.json !== undefined ? JSON.stringify(next.json) : "");
    const respHeaders = new Headers(next.headers ?? {});
    return new Response(text, { status, headers: respHeaders });
  }) as unknown as typeof fetch;
  return { fetch: f, calls, queue };
}

export function makeClient(responses: MockResponse[] = [], opts: { maxRetries?: number } = {}): {
  client: InfraiClient;
  calls: MockCall[];
} {
  const m = makeMockFetch(responses);
  const client = new InfraiClient({
    apiKey: "ifr_sk_test_abc123",
    baseUrl: "https://api.test.infrailab.com",
    fetchImpl: m.fetch,
    maxRetries: opts.maxRetries ?? 0,
  });
  return { client, calls: m.calls };
}
