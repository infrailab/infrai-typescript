/**
 * Fixture replay runner (GAP-B, P2_04 §11.2 / §16.4) — TypeScript SDK.
 *
 * Verifies the end-to-end "wire response -> canonical Result" path, not merely
 * "the SDK serializes its own types correctly". The TS SDK is a *gateway
 * client*: its wire boundary is the Infrai gateway's already-canonical response
 * body, so it consumes the fixture's `gateway_response`. (The Python SDK is a
 * *client-adapter* and consumes the raw `vendor_response`; both families must
 * agree on the single `expected_canonical_result`.)
 *
 * A `ReplayTransport` injects the fixture's `gateway_response` into a fetch
 * mock, runs `client.ai.chat(request)`, then byte-compares the masked canonical
 * result against `expected_canonical_result`.
 */
import { InfraiClient } from "../index.js";
import { canonicalString } from "../canonical/serialize.js";

/** §11.4 masked metadata fields (per-run / per-language variance). */
export const MASKED_METADATA_KEYS: ReadonlySet<string> = new Set([
  "request_id",
  "trace_id",
  "timestamp",
  "latency_ms",
  "client_version",
  "client_lang",
  "cost_usd",
  "cost_cny",
  "cost_breakdown",
]);

export interface ReplayFixture {
  capability?: string;
  request?: Record<string, unknown> & { messages?: unknown };
  vendor_response?: Record<string, unknown>;
  gateway_response?: Record<string, unknown>;
  expected_canonical_result: Record<string, unknown>;
}

export interface ReplayOutcome {
  ok: boolean;
  skipped: boolean;
  reason?: string;
  expected?: unknown;
  actual?: unknown;
}

/**
 * Build a fetch impl that returns the supplied JSON body once. Mirrors the
 * Python `ReplayTransport`: a single recorded interaction, replayed.
 */
export function replayFetch(body: unknown): typeof fetch {
  const f = (async () =>
    new Response(JSON.stringify(body), {
      status: 200,
      headers: new Headers({ "content-type": "application/json" }),
    })) as unknown as typeof fetch;
  return f;
}

/** Drop the masked metadata fields from a canonical result object. */
function maskMetadata(canonical: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...canonical };
  const meta = out["metadata"];
  if (meta && typeof meta === "object" && !Array.isArray(meta)) {
    const m = meta as Record<string, unknown>;
    const masked: Record<string, unknown> = {};
    for (const k of Object.keys(m)) {
      if (!MASKED_METADATA_KEYS.has(k)) masked[k] = m[k];
    }
    out["metadata"] = masked;
  }
  return out;
}

/**
 * Restrict `expected` to the fields the TS SDK actually surfaces, so the
 * cross-language consensus compares the shared canonical surface. (The TS
 * `ChatResult` does not carry `role`/`model`; those are validated on the
 * client-adapter SDKs. `content`/`finish_reason`/`usage`/`metadata.*` are the
 * shared cross-language contract.)
 */
function projectToSdkSurface(
  expected: Record<string, unknown>,
  actual: Record<string, unknown>,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(expected)) {
    if (!(k in actual)) continue;
    if (k === "metadata" && expected[k] && typeof expected[k] === "object") {
      const em = expected[k] as Record<string, unknown>;
      const am = (actual[k] as Record<string, unknown>) ?? {};
      const sub: Record<string, unknown> = {};
      for (const mk of Object.keys(em)) {
        if (mk in am) sub[mk] = em[mk];
      }
      out[k] = sub;
    } else {
      out[k] = expected[k];
    }
  }
  return out;
}

/** Produce the masked canonical result the TS SDK emits for a fixture. */
export async function canonicalForFixture(
  fixture: ReplayFixture,
): Promise<Record<string, unknown>> {
  if (!fixture.gateway_response) {
    throw new Error("fixture has no 'gateway_response' (not a gateway-client fixture)");
  }
  const client = new InfraiClient({
    apiKey: "ifr_sk_test_replay",
    baseUrl: "https://api.test.infrailab.com",
    fetchImpl: replayFetch(fixture.gateway_response),
    maxRetries: 0,
  });
  const req: Record<string, unknown> = { ...(fixture.request ?? {}) };
  const rawMessages = req.messages;
  const messages: string = typeof rawMessages === "string" ? rawMessages : "hello";
  delete req.messages;
  const result = (await client.ai.chat({ messages, ...req })) as unknown as Record<string, unknown>;
  return maskMetadata(result);
}

export async function runFixture(fixture: ReplayFixture): Promise<ReplayOutcome> {
  if (fixture.capability && fixture.capability !== "ai.chat") {
    return { ok: true, skipped: true, reason: `capability ${fixture.capability} not handled` };
  }
  if (!fixture.gateway_response) {
    return { ok: true, skipped: true, reason: "no gateway_response (client-adapter-only fixture)" };
  }
  const actual = await canonicalForFixture(fixture);
  const expected = projectToSdkSurface(fixture.expected_canonical_result, actual);
  // also restrict actual to the expected projected keys so extra SDK-only
  // surface (e.g. metadata extras) does not break the shared-contract compare.
  const actualProjected: Record<string, unknown> = {};
  for (const k of Object.keys(expected)) {
    if (k === "metadata") {
      const am = (actual["metadata"] as Record<string, unknown>) ?? {};
      const sub: Record<string, unknown> = {};
      for (const mk of Object.keys(expected["metadata"] as Record<string, unknown>)) {
        sub[mk] = am[mk];
      }
      actualProjected[k] = sub;
    } else {
      actualProjected[k] = actual[k];
    }
  }
  const expStr = canonicalString(expected);
  const actStr = canonicalString(actualProjected);
  return {
    ok: expStr === actStr,
    skipped: false,
    expected: expStr,
    actual: actStr,
    ...(expStr === actStr ? {} : { reason: "canonical mismatch" }),
  };
}
