/**
 * fetch-based HTTP transport.
 *
 * Zero deps. Works on Node 20+, Bun, Deno, Cloudflare Workers, and
 * modern browsers (BFF only — never expose a project key).
 *
 * Cross-cutting features:
 *   - Bearer auth (api key)
 *   - `Idempotency-Key` header auto-generated for write methods (UUID v4)
 *   - `X-Infrai-Request-Id` / `X-Infrai-Client-Lang: ts` / `client-version`
 *   - JSON body via canonical serialize (sorted keys, no whitespace, LF)
 *   - Exponential backoff retry for retryable error codes
 *   - AbortSignal pass-through
 */
import { canonicalSerialize } from "../canonical/serialize.js";
import { errorFromHttp, InfraiError, isRetryableCode } from "../errors/index.js";
import { sleepWithJitter } from "./retry.js";

export interface HttpTransportOptions {
  baseUrl: string;
  apiKey: string;
  userAgent?: string;
  defaultHeaders?: Record<string, string>;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  clientVersion?: string;
  maxRetries?: number;
}

export interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  path: string;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
  idempotencyKey?: string;
  module?: string;
  signal?: AbortSignal;
  /** Skip retry even for retryable codes (default: false). */
  noRetry?: boolean;
}

export interface InfraiResponse<T = unknown> {
  data: T;
  requestId: string | undefined;
  traceId: string | undefined;
  status: number;
  headers: Headers;
}

const WRITE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export class HttpTransport {
  public readonly baseUrl: string;
  public readonly apiKey: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;
  private readonly maxRetries: number;
  private readonly clientVersion: string;

  constructor(opts: HttpTransportOptions) {
    if (!opts.apiKey) {
      throw new InfraiError({
        code: "UNAUTHORIZED",
        message: "InfraiClient requires apiKey",
      });
    }
    this.baseUrl = stripTrailingSlash(opts.baseUrl || "https://api.infrailab.com");
    this.apiKey = opts.apiKey;
    this.timeoutMs = opts.timeoutMs ?? 30_000;
    this.maxRetries = opts.maxRetries ?? 3;
    this.clientVersion = opts.clientVersion ?? "1.0.0-rc.1";
    const f = opts.fetchImpl ?? (globalThis as { fetch?: typeof fetch }).fetch;
    if (!f) {
      throw new InfraiError({
        code: "INTERNAL_ERROR",
        message: "global fetch unavailable; provide opts.fetchImpl",
      });
    }
    this.fetchImpl = f.bind(globalThis);
    this.defaultHeaders = {
      "User-Agent": opts.userAgent ?? `infrai-ts/${this.clientVersion}`,
      "X-Infrai-Client-Lang": "ts",
      "X-Infrai-Client-Version": this.clientVersion,
      ...opts.defaultHeaders,
    };
  }

  async request<T = unknown>(opts: RequestOptions): Promise<InfraiResponse<T>> {
    const method = opts.method ?? "GET";
    const requestId = generateUuidV4();
    let attempt = 0;
    let lastErr: unknown;

    while (attempt <= this.maxRetries) {
      try {
        return await this._send<T>(method, opts, requestId, attempt);
      } catch (err) {
        lastErr = err;
        if (
          !(err instanceof InfraiError) ||
          opts.noRetry ||
          !err.retryable ||
          !isRetryableCode(err.code) ||
          attempt === this.maxRetries
        ) {
          throw err;
        }
        const delay =
          err.retryAfterMs ??
          backoffDelay(attempt);
        await sleepWithJitter(delay);
        attempt += 1;
      }
    }
    throw lastErr;
  }

  private async _send<T>(
    method: string,
    opts: RequestOptions,
    requestId: string,
    attempt: number,
  ): Promise<InfraiResponse<T>> {
    const url = this._url(opts.path, opts.query);
    const headers: Record<string, string> = {
      ...this.defaultHeaders,
      Authorization: `Bearer ${this.apiKey}`,
      "X-Infrai-Request-Id": requestId,
      "X-Infrai-Attempt": String(attempt),
      ...opts.headers,
    };
    // Contract (contract.yaml §3 / OBS-1): idempotency_key MUST NOT appear in
    // the JSON body — header-only. 13/14 modules spread `opts` (which carries
    // idempotency_key) straight into the body; strip it centrally here so the
    // canonical content_hash is byte-identical across SDKs. Adopt the in-body
    // value as the Idempotency-Key header when no explicit key was passed.
    let inBodyIdemKey: string | undefined;
    let outBody = opts.body;
    if (
      outBody !== undefined &&
      outBody !== null &&
      typeof outBody === "object" &&
      !Array.isArray(outBody) &&
      "idempotency_key" in (outBody as Record<string, unknown>)
    ) {
      const rec = outBody as Record<string, unknown>;
      const v = rec["idempotency_key"];
      if (typeof v === "string" && v) inBodyIdemKey = v;
      const { idempotency_key: _drop, ...rest } = rec;
      outBody = rest;
    }
    let body: BodyInit | undefined;
    if (outBody !== undefined && outBody !== null) {
      const bytes = canonicalSerialize(outBody);
      body = bytes as unknown as BodyInit;
      headers["Content-Type"] = "application/json; charset=utf-8";
    }
    if (WRITE_METHODS.has(method)) {
      headers["Idempotency-Key"] =
        opts.idempotencyKey ?? inBodyIdemKey ?? generateUuidV4();
    }
    if (opts.signal?.aborted) {
      throw new InfraiError({
        code: "VENDOR_TIMEOUT",
        message: "request was aborted before send",
        module: opts.module,
        retryable: false,
      });
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), this.timeoutMs);
    const composedSignal = opts.signal
      ? anySignal([opts.signal, ctrl.signal])
      : ctrl.signal;
    try {
      const res = await this.fetchImpl(url, {
        method,
        headers,
        body,
        signal: composedSignal,
      });
      const text = await res.text();
      let parsed: unknown = undefined;
      if (text) {
        try {
          parsed = JSON.parse(text);
        } catch {
          parsed = { raw: text };
        }
      }
      // Contract (contract.yaml §6): request_id is authoritative in
      // metadata.request_id (error.request_id on error envelopes); the
      // X-Request-Id / X-Infrai-Request-Id header is a fallback only.
      const respRequestId =
        requestIdFromEnvelope(parsed) ??
        res.headers.get("x-infrai-request-id") ??
        res.headers.get("x-request-id") ??
        requestId;
      const traceId = res.headers.get("x-infrai-trace-id") ?? undefined;
      if (!res.ok) {
        const retryAfterMs = parseRetryAfter(res.headers.get("retry-after"));
        throw errorFromHttp(res.status, parsed, opts.module, respRequestId, retryAfterMs);
      }
      return {
        data: (parsed ?? null) as T,
        status: res.status,
        requestId: respRequestId,
        traceId,
        headers: res.headers,
      };
    } catch (err) {
      if (err instanceof InfraiError) throw err;
      // network / abort / timeout
      const e = err as Error;
      const aborted = e?.name === "AbortError";
      throw new InfraiError({
        code: aborted ? "VENDOR_TIMEOUT" : "NETWORK_ERROR",
        message: aborted ? "request timed out" : (e?.message ?? "network error"),
        module: opts.module,
        retryable: true,
        cause: err,
      });
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Bare public GET for meta-endpoints (e.g. §13.5 `/v1/discovery`) that are
   * served WITHOUT the canonical `{ok,data}` envelope and WITHOUT requiring a
   * key. Reuses this transport's `fetchImpl` / `baseUrl` / `apiKey` (no new HTTP
   * dependency) so tests mock it via the same injected fetch.
   *
   * Differences from `request()`: no retries, no idempotency header, no body /
   * canonical-serialize, a caller-supplied SHORT timeout (independent of the
   * 30s default), and it returns the raw parsed body + status rather than
   * throwing on non-2xx — the caller (discovery) decides whether a non-2xx is a
   * fallback trigger or an honest 404. The api key is sent as a Bearer when
   * present (the endpoint is public, but the edge accepts it). Connect /
   * timeout / abort surface as a thrown InfraiError(NETWORK_ERROR/VENDOR_TIMEOUT)
   * — also a fallback trigger for the caller.
   */
  async getPublic(
    path: string,
    opts: { timeoutMs?: number; query?: Record<string, string | number | boolean | undefined> } = {},
  ): Promise<{ status: number; body: unknown; isJson: boolean }> {
    const url = this._url(path, opts.query);
    const headers: Record<string, string> = {
      ...this.defaultHeaders,
      Accept: "application/json",
    };
    if (this.apiKey) headers["Authorization"] = `Bearer ${this.apiKey}`;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? this.timeoutMs);
    try {
      const res = await this.fetchImpl(url, { method: "GET", headers, signal: ctrl.signal });
      const text = await res.text();
      let parsed: unknown = undefined;
      let isJson = false;
      if (text) {
        try {
          parsed = JSON.parse(text);
          isJson = true;
        } catch {
          parsed = { raw: text };
          isJson = false;
        }
      }
      return { status: res.status, body: parsed, isJson };
    } catch (err) {
      if (err instanceof InfraiError) throw err;
      const e = err as Error;
      const aborted = e?.name === "AbortError";
      throw new InfraiError({
        code: aborted ? "VENDOR_TIMEOUT" : "NETWORK_ERROR",
        message: aborted ? "discovery request timed out" : (e?.message ?? "network error"),
        retryable: true,
        cause: err,
      });
    } finally {
      clearTimeout(timer);
    }
  }

  private _url(path: string, query?: Record<string, string | number | boolean | undefined>): string {
    const base = path.startsWith("http") ? path : this.baseUrl + (path.startsWith("/") ? path : "/" + path);
    if (!query) return base;
    const qs: string[] = [];
    for (const [k, v] of Object.entries(query)) {
      if (v === undefined || v === null) continue;
      qs.push(encodeURIComponent(k) + "=" + encodeURIComponent(String(v)));
    }
    if (!qs.length) return base;
    return base + (base.includes("?") ? "&" : "?") + qs.join("&");
  }
}

function stripTrailingSlash(s: string): string {
  return s.endsWith("/") ? s.slice(0, -1) : s;
}

/**
 * Parse an HTTP `Retry-After` header into milliseconds.
 * Supports the two RFC 7231 forms: delta-seconds (e.g. "120") and an
 * HTTP-date (e.g. "Wed, 21 Oct 2026 07:28:00 GMT"). Returns undefined for
 * a missing / unparseable value so the caller falls back to exponential
 * backoff.
 */
export function parseRetryAfter(value: string | null | undefined): number | undefined {
  if (value == null) return undefined;
  const trimmed = value.trim();
  if (trimmed === "") return undefined;
  // delta-seconds
  if (/^\d+$/.test(trimmed)) {
    return Number(trimmed) * 1000;
  }
  // HTTP-date
  const when = Date.parse(trimmed);
  if (!Number.isNaN(when)) {
    return Math.max(0, when - Date.now());
  }
  return undefined;
}

/**
 * Extract request_id from a parsed envelope per contract.yaml §6:
 * metadata.request_id (success) or error.request_id (error). Returns undefined
 * so the caller falls back to the response header / locally-generated id.
 */
export function requestIdFromEnvelope(parsed: unknown): string | undefined {
  if (!parsed || typeof parsed !== "object") return undefined;
  const obj = parsed as Record<string, unknown>;
  const meta = obj["metadata"];
  if (meta && typeof meta === "object") {
    const rid = (meta as Record<string, unknown>)["request_id"];
    if (typeof rid === "string" && rid) return rid;
  }
  const err = obj["error"];
  if (err && typeof err === "object") {
    const rid = (err as Record<string, unknown>)["request_id"];
    if (typeof rid === "string" && rid) return rid;
  }
  return undefined;
}

function backoffDelay(attempt: number): number {
  const base = 100;
  return Math.min(base * 2 ** attempt, 5000);
}

/** UUID v4 generator using Web Crypto. */
export function generateUuidV4(): string {
  const c = (globalThis as { crypto?: Crypto }).crypto;
  if (c?.randomUUID) return c.randomUUID();
  const bytes = new Uint8Array(16);
  if (c?.getRandomValues) c.getRandomValues(bytes);
  else for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
  bytes[6] = ((bytes[6] as number) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] as number) & 0x3f) | 0x80;
  const h = (n: number) => n.toString(16).padStart(2, "0");
  const b = Array.from(bytes, h).join("");
  return `${b.slice(0, 8)}-${b.slice(8, 12)}-${b.slice(12, 16)}-${b.slice(16, 20)}-${b.slice(20)}`;
}

/** Combine multiple AbortSignals into one. */
function anySignal(signals: AbortSignal[]): AbortSignal {
  const ctrl = new AbortController();
  for (const s of signals) {
    if (s.aborted) {
      ctrl.abort();
      return ctrl.signal;
    }
    s.addEventListener("abort", () => ctrl.abort(), { once: true });
  }
  return ctrl.signal;
}
