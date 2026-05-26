import { describe, it, expect } from "vitest";
import {
  ErrorCodes,
  ERROR_REGISTRY,
  RETRY_POLICY_DEFAULT,
  InfraiError,
  isRetryableCode,
  errorFromHttp,
} from "../src/index.js";

describe("error registry", () => {
  it("has > 200 codes (SSOT count drift guard)", () => {
    expect(ErrorCodes.length).toBeGreaterThanOrEqual(270);
  });

  it("every code has a registry entry", () => {
    for (const code of ErrorCodes) {
      const spec = ERROR_REGISTRY[code];
      expect(spec).toBeDefined();
      expect(spec.code).toBe(code);
      expect(typeof spec.http_status).toBe("number");
      expect(typeof spec.retryable).toBe("boolean");
    }
  });

  it("retryable codes all have backoff hints", () => {
    for (const code of ErrorCodes) {
      const spec = ERROR_REGISTRY[code];
      if (spec.retryable) {
        expect(spec.backoff).not.toBeNull();
      }
    }
  });

  it("RETRY_POLICY_DEFAULT exposes whitelist", () => {
    expect(Array.isArray(RETRY_POLICY_DEFAULT.retryable_codes)).toBe(true);
    expect(RETRY_POLICY_DEFAULT.retryable_codes.length).toBeGreaterThan(5);
    expect(RETRY_POLICY_DEFAULT.retryable_codes.includes("NETWORK_ERROR")).toBe(true);
  });

  it("isRetryableCode matches whitelist", () => {
    expect(isRetryableCode("NETWORK_ERROR")).toBe(true);
    expect(isRetryableCode("INVALID_ARGUMENT")).toBe(false);
    expect(isRetryableCode("NOT_A_REAL_CODE")).toBe(false);
  });
});

describe("InfraiError", () => {
  it("extends Error", () => {
    const e = new InfraiError({ code: "INVALID_ARGUMENT" });
    expect(e instanceof Error).toBe(true);
    expect(e instanceof InfraiError).toBe(true);
    expect(e.code).toBe("INVALID_ARGUMENT");
  });

  it("populates httpStatus / retryable from registry", () => {
    const e = new InfraiError({ code: "NETWORK_ERROR" });
    expect(e.httpStatus).toBeGreaterThanOrEqual(500);
    expect(e.retryable).toBe(true);
  });

  it("falls back when code is unknown", () => {
    const e = new InfraiError({ code: "MY_CUSTOM_CODE" });
    expect(e.httpStatus).toBe(500);
    expect(e.retryable).toBe(false);
    expect(e.isKnownCode()).toBe(false);
  });

  it("isKnownCode returns true for SSOT codes", () => {
    expect(new InfraiError({ code: "INVALID_ARGUMENT" }).isKnownCode()).toBe(true);
  });

  it("toJSON includes all key fields", () => {
    const e = new InfraiError({
      code: "RATE_LIMIT_USER",
      requestId: "req_123",
      traceId: "tr_abc",
      retryAfterMs: 1500,
      module: "ai-runtime",
    });
    const j = e.toJSON();
    expect(j.code).toBe("RATE_LIMIT_USER");
    expect(j.request_id).toBe("req_123");
    expect(j.trace_id).toBe("tr_abc");
    expect(j.retry_after_ms).toBe(1500);
    expect(j.module).toBe("ai-runtime");
  });

  it("preserves cause", () => {
    const cause = new Error("net");
    const e = new InfraiError({ code: "NETWORK_ERROR", cause });
    expect(e.cause).toBe(cause);
  });
});

describe("errorFromHttp", () => {
  it("parses { error: { code, message } } shape", () => {
    const e = errorFromHttp(429, {
      error: {
        code: "RATE_LIMIT_USER",
        message: "slow down",
        request_id: "req_xyz",
      },
    });
    expect(e.code).toBe("RATE_LIMIT_USER");
    expect(e.message).toBe("slow down");
    expect(e.requestId).toBe("req_xyz");
    expect(e.retryable).toBe(true);
  });

  it("defaults to INTERNAL_ERROR when body is empty", () => {
    const e = errorFromHttp(500, {});
    expect(e.code).toBe("INTERNAL_ERROR");
    expect(e.httpStatus).toBe(500);
  });
});
