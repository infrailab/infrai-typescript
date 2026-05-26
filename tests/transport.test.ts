import { describe, it, expect } from "vitest";
import { makeClient } from "./_mock.js";
import { computeBackoff, generateUuidV4, parseRateLimit } from "../src/index.js";

describe("transport / retry", () => {
  it("retries retryable errors and eventually succeeds", async () => {
    const { client, calls } = makeClient(
      [
        { status: 503, json: { error: { code: "VENDOR_DOWN", message: "" } } },
        { status: 200, json: { balance_usd: 1, currency: "USD" } },
      ],
      { maxRetries: 1 },
    );
    const r = await client.account.balance();
    expect(r.balance_usd).toBe(1);
    expect(calls.length).toBe(2);
  });

  it("does not retry non-retryable errors", async () => {
    const { client, calls } = makeClient(
      [{ status: 400, json: { error: { code: "INVALID_ARGUMENT", message: "" } } }],
      { maxRetries: 3 },
    );
    await expect(client.account.balance()).rejects.toMatchObject({ code: "INVALID_ARGUMENT" });
    expect(calls.length).toBe(1);
  });

  it("computeBackoff respects max", () => {
    const b = computeBackoff(20, { initialMs: 100, maxMs: 1000, jitter: false });
    expect(b).toBeLessThanOrEqual(1000);
  });

  it("generateUuidV4 returns valid format", () => {
    const u = generateUuidV4();
    expect(u).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it("parseRateLimit reads headers", () => {
    const h = new Headers({ "x-ratelimit-limit": "100", "x-ratelimit-remaining": "42" });
    const r = parseRateLimit(h);
    expect(r.limit).toBe(100);
    expect(r.remaining).toBe(42);
  });

  it("AbortSignal cancels in-flight request", async () => {
    const { client } = makeClient([{ status: 200, json: {} }], { maxRetries: 0 });
    const ctrl = new AbortController();
    ctrl.abort();
    await expect(
      client.transport.request({ method: "GET", path: "/v1/account", signal: ctrl.signal }),
    ).rejects.toThrow();
  });
});
