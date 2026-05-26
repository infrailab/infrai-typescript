/**
 * Infrai error class hierarchy.
 *
 * All SDK and HTTP errors surface as `InfraiError` with a typed `.code`
 * drawn from the SSOT `ErrorCodes` union. Use `error.retryable` to decide
 * whether to back-off and try again.
 */
import { ERROR_REGISTRY, ErrorCodes, type ErrorCode, type ErrorSpec, RETRY_POLICY_DEFAULT } from "./generated.js";

export { ERROR_REGISTRY, ErrorCodes, RETRY_POLICY_DEFAULT };
export type { ErrorCode, ErrorSpec };

export interface InfraiErrorInit {
  code: ErrorCode | string;
  message?: string;
  module?: string;
  httpStatus?: number;
  retryable?: boolean;
  retryAfterMs?: number;
  requestId?: string;
  traceId?: string;
  param?: string;
  docsUrl?: string;
  cause?: unknown;
}

export class InfraiError extends Error {
  public readonly code: ErrorCode | string;
  public readonly module: string | undefined;
  public readonly httpStatus: number;
  public readonly retryable: boolean;
  public readonly retryAfterMs: number | undefined;
  public readonly requestId: string | undefined;
  public readonly traceId: string | undefined;
  public readonly param: string | undefined;
  public readonly docsUrl: string | undefined;
  public override readonly cause: unknown;

  constructor(init: InfraiErrorInit) {
    const spec = lookupSpec(init.code);
    const message =
      init.message ??
      spec?.human_hint ??
      `Infrai error: ${init.code}`;
    super(message);
    this.name = "InfraiError";
    this.code = init.code;
    this.module = init.module;
    this.httpStatus = init.httpStatus ?? spec?.http_status ?? 500;
    this.retryable = init.retryable ?? spec?.retryable ?? false;
    this.retryAfterMs = init.retryAfterMs;
    this.requestId = init.requestId;
    this.traceId = init.traceId;
    this.param = init.param;
    this.docsUrl = init.docsUrl;
    this.cause = init.cause;
    // Restore prototype chain for ES5 targets.
    Object.setPrototypeOf(this, InfraiError.prototype);
  }

  /** True if `code` is in the SSOT closed-set registry. */
  isKnownCode(): boolean {
    return knownCodes.has(this.code);
  }

  toJSON(): Record<string, unknown> {
    return {
      name: this.name,
      code: this.code,
      module: this.module,
      message: this.message,
      http_status: this.httpStatus,
      retryable: this.retryable,
      retry_after_ms: this.retryAfterMs,
      request_id: this.requestId,
      trace_id: this.traceId,
      param: this.param,
      docs_url: this.docsUrl,
    };
  }
}

const knownCodes: ReadonlySet<string> = new Set(ErrorCodes);

function lookupSpec(code: string): ErrorSpec | undefined {
  if (knownCodes.has(code)) {
    return (ERROR_REGISTRY as Record<string, ErrorSpec>)[code];
  }
  return undefined;
}

/**
 * True if a code is part of the default retry whitelist
 * (NETWORK_ERROR / VENDOR_TIMEOUT / RATE_LIMIT_* / ...).
 */
export function isRetryableCode(code: string): boolean {
  return (RETRY_POLICY_DEFAULT.retryable_codes as readonly string[]).includes(code);
}

/**
 * Build an InfraiError from an HTTP response body (best-effort parse).
 *
 * `retryAfterMs` (when provided) is the parsed `Retry-After` response header
 * in milliseconds; it takes precedence over a body-level `retry_after_ms`
 * field. The transport uses it to honor server-directed backoff on 429s.
 */
export function errorFromHttp(
  status: number,
  body: unknown,
  module?: string,
  requestId?: string,
  retryAfterMs?: number,
): InfraiError {
  const b = (body ?? {}) as Record<string, unknown>;
  const errBlock = (b["error"] ?? b) as Record<string, unknown>;
  const code =
    typeof errBlock["code"] === "string" ? (errBlock["code"] as string) : "INTERNAL_ERROR";
  const message =
    typeof errBlock["message"] === "string" ? (errBlock["message"] as string) : undefined;
  const bodyRetryAfter =
    typeof errBlock["retry_after_ms"] === "number" ? (errBlock["retry_after_ms"] as number) : undefined;
  const effectiveRetryAfter = retryAfterMs ?? bodyRetryAfter;
  return new InfraiError({
    code,
    message,
    module,
    httpStatus: status,
    ...(effectiveRetryAfter !== undefined ? { retryAfterMs: effectiveRetryAfter } : {}),
    requestId: requestId ?? (typeof errBlock["request_id"] === "string" ? (errBlock["request_id"] as string) : undefined),
    traceId: typeof errBlock["trace_id"] === "string" ? (errBlock["trace_id"] as string) : undefined,
    param: typeof errBlock["param"] === "string" ? (errBlock["param"] as string) : undefined,
    docsUrl: typeof errBlock["docs_url"] === "string" ? (errBlock["docs_url"] as string) : undefined,
  });
}
