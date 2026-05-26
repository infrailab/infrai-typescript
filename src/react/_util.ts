/** Internal utilities — robust error coercion that survives dual-module
 *  copies (vitest sometimes loads `errors/index.js` twice under different
 *  resolution paths). We trust the duck-typed `code`/`module` shape. */
import { InfraiError } from "../errors/index.js";

interface InfraiErrorShape {
  code: string;
  message?: string;
  module?: string;
  httpStatus?: number;
  retryable?: boolean;
  retryAfterMs?: number;
  requestId?: string;
  traceId?: string;
  param?: string;
  docsUrl?: string;
}

function looksLikeInfraiError(x: unknown): x is InfraiErrorShape {
  if (!x || typeof x !== "object") return false;
  const o = x as Record<string, unknown>;
  return typeof o["code"] === "string" && (o["name"] === "InfraiError" || x instanceof Error);
}

export function toInfraiError(e: unknown): InfraiError {
  if (e instanceof InfraiError) return e;
  if (looksLikeInfraiError(e)) {
    return new InfraiError({
      code: e.code,
      ...(e.message !== undefined ? { message: e.message } : {}),
      ...(e.module !== undefined ? { module: e.module } : {}),
      ...(e.httpStatus !== undefined ? { httpStatus: e.httpStatus } : {}),
      ...(e.retryable !== undefined ? { retryable: e.retryable } : {}),
      ...(e.retryAfterMs !== undefined ? { retryAfterMs: e.retryAfterMs } : {}),
      ...(e.requestId !== undefined ? { requestId: e.requestId } : {}),
      ...(e.traceId !== undefined ? { traceId: e.traceId } : {}),
      ...(e.param !== undefined ? { param: e.param } : {}),
      ...(e.docsUrl !== undefined ? { docsUrl: e.docsUrl } : {}),
    });
  }
  return new InfraiError({ code: "INTERNAL_ERROR", message: String(e) });
}
