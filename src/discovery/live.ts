/**
 * live.ts — the LIVE (dynamic) §13.5 discovery layer.
 *
 * The edge serves two read-only, PUBLIC meta-endpoints (like `/openapi.json`,
 * no key / wallet / idempotency required):
 *
 *   GET {baseUrl}/v1/discovery
 *     → { version, generated_at,
 *         capabilities: [ { id, module, namespace, method, path,
 *                           available, regions, vendors } ] }
 *
 *   GET {baseUrl}/v1/discovery/{capability}
 *     → { id, module, namespace, action, method, path, idempotent,
 *         available, vendors, regions,
 *         params (JSON Schema; `vendor.enum` overlaid with the CURRENT vendors),
 *         errors, examples, models_tracked, params_note? }
 *
 * These carry the CURRENT vendors / availability / regions — the data the
 * vendored static manifest cannot (it freezes availability at build time and
 * has NO vendor info). `client.discover.*` queries these FIRST and only falls
 * back to the static manifest when the edge is unreachable (timeout / connect
 * error / non-2xx / non-JSON).
 *
 * Transport reuse: every GET goes through `HttpTransport.getPublic` — the SAME
 * `fetchImpl` / `baseUrl` / `apiKey` the rest of the client uses (no new HTTP
 * dependency), with a SHORT timeout so the static fallback stays snappy. Both
 * the bare body and an `{ ok, data }` envelope are accepted (the edge serves it
 * bare today; the envelope form is handled defensively). A live 404 on the
 * detail endpoint is an HONEST "unknown capability" (surfaced as the NOT_FOUND
 * sentinel), NOT a fallback trigger.
 */
import type { HttpTransport } from "../transport/http.js";

/** Default live-fetch timeout (ms). Short so fallback to static is snappy. */
export const LIVE_DISCOVERY_TIMEOUT_MS = 2500;

/** One capability row from `GET /v1/discovery`. */
export interface LiveIndexRaw {
  id: string;
  module: string;
  namespace: string;
  method: string;
  path: string;
  available: boolean;
  regions: string[];
  vendors: string[];
}

/** The `GET /v1/discovery` payload. */
export interface LiveIndexRawPayload {
  version: string;
  generated_at?: string;
  capabilities: LiveIndexRaw[];
}

/** The `GET /v1/discovery/{capability}` payload. */
export interface LiveDetailRaw {
  id: string;
  module: string;
  namespace: string;
  action?: string;
  method: string;
  path: string;
  idempotent: boolean;
  available: boolean;
  vendors: string[];
  regions: string[];
  params: Record<string, unknown>;
  errors: string[];
  examples: Record<string, unknown>;
  models_tracked?: boolean;
  params_note?: string;
}

/** Sentinel: the LIVE edge definitively reported the capability unknown (404). */
export const LIVE_NOT_FOUND = Symbol("infrai.discovery.live.notFound");
export type LiveNotFound = typeof LIVE_NOT_FOUND;

/** Outcome of a live fetch: parsed payload, an honest 404, or a fallback reason. */
export type LiveFetch<T> =
  | { ok: true; value: T }
  | { ok: "not-found" }
  | { ok: false; reason: string };

/**
 * Unwrap a discovery response body. The edge returns the payload BARE today; we
 * also accept an `{ ok, data }` envelope defensively. An `{ ok:false }` envelope
 * (or a missing `data`) is treated as a failure so the caller falls back.
 */
function unwrap(body: unknown): { ok: true; value: unknown } | { ok: false; reason: string } {
  if (body && typeof body === "object" && "ok" in body) {
    const env = body as { ok: unknown; data?: unknown; error?: { message?: string } };
    if (env.ok === false) {
      return { ok: false, reason: env.error?.message ?? "edge returned ok:false" };
    }
    if ("data" in env && env.data && typeof env.data === "object") {
      return { ok: true, value: env.data };
    }
    return { ok: true, value: body };
  }
  if (body && typeof body === "object") return { ok: true, value: body };
  return { ok: false, reason: "edge returned non-object body" };
}

/**
 * GET a discovery path through the transport with a short timeout. Returns the
 * unwrapped JSON on a 2xx, the not-found marker on a 404, or a failure reason on
 * timeout / connect error / other non-2xx / non-JSON / `{ok:false}` — every one
 * of which (except the 404) triggers static fallback in the caller.
 */
async function getDiscovery(
  transport: HttpTransport,
  path: string,
  timeoutMs: number,
): Promise<{ ok: true; value: unknown } | { ok: "not-found" } | { ok: false; reason: string }> {
  let res: { status: number; body: unknown; isJson: boolean };
  try {
    res = await transport.getPublic(path, { timeoutMs });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    return { ok: false, reason: `edge unreachable: ${msg}` };
  }
  if (res.status === 404) return { ok: "not-found" };
  if (!res.isJson) {
    return { ok: false, reason: `edge returned non-JSON (HTTP ${res.status})` };
  }
  if (res.status >= 400) {
    const err = unwrap(res.body);
    const reason = err.ok ? "" : `: ${err.reason}`;
    return { ok: false, reason: `edge HTTP ${res.status}${reason}` };
  }
  return unwrap(res.body);
}

/** Fetch the live capability index (`GET /v1/discovery`). */
export async function fetchLiveIndex(
  transport: HttpTransport,
  timeoutMs: number = LIVE_DISCOVERY_TIMEOUT_MS,
): Promise<LiveFetch<LiveIndexRawPayload>> {
  const res = await getDiscovery(transport, "/v1/discovery", timeoutMs);
  if (res.ok === "not-found") {
    // The index itself 404ing is not "unknown capability" — treat as unreachable.
    return { ok: false, reason: "edge HTTP 404 on /v1/discovery" };
  }
  if (!res.ok) return res;
  const v = res.value as Partial<LiveIndexRawPayload>;
  if (!Array.isArray(v.capabilities)) {
    return { ok: false, reason: "live index missing capabilities[]" };
  }
  return {
    ok: true,
    value: {
      version: typeof v.version === "string" ? v.version : "v1",
      ...(typeof v.generated_at === "string" ? { generated_at: v.generated_at } : {}),
      capabilities: v.capabilities as LiveIndexRaw[],
    },
  };
}

/** Fetch the live detail for one capability id (`GET /v1/discovery/{cap}`). */
export async function fetchLiveDetail(
  transport: HttpTransport,
  capability: string,
  timeoutMs: number = LIVE_DISCOVERY_TIMEOUT_MS,
): Promise<LiveFetch<LiveDetailRaw>> {
  const res = await getDiscovery(
    transport,
    `/v1/discovery/${encodeURIComponent(capability)}`,
    timeoutMs,
  );
  if (res.ok === "not-found") return { ok: "not-found" };
  if (!res.ok) return res;
  const v = res.value as Partial<LiveDetailRaw>;
  if (typeof v.id !== "string") {
    return { ok: false, reason: "live detail missing id" };
  }
  return { ok: true, value: v as LiveDetailRaw };
}
