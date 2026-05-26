import { describe, it, expect } from "vitest";
import { InfraiClient, InfraiError, SDK_VERSION, ErrorCodes } from "../src/index.js";
import { makeClient } from "./_mock.js";

describe("InfraiClient", () => {
  it("requires apiKey", () => {
    expect(() => new InfraiClient({ apiKey: "" })).toThrow(InfraiError);
  });

  it("constructs all 16 namespaces", () => {
    const { client } = makeClient();
    expect(client.ai).toBeDefined();
    expect(client.email).toBeDefined();
    expect(client.job).toBeDefined();
    expect(client.observability).toBeDefined();
    expect(client.publicUrl).toBeDefined();
    expect(client.account).toBeDefined();
    expect(client.sms).toBeDefined();
    expect(client.captcha).toBeDefined();
    expect(client.pdf).toBeDefined();
    expect(client.image).toBeDefined();
    expect(client.realtime).toBeDefined();
    expect(client.storage).toBeDefined();
    expect(client.video).toBeDefined();
    expect(client.billing).toBeDefined();
    // deploy / db / auth archived 2026-05-24 (R9 — Phase 3 candidates).
    expect(client.analytics).toBeDefined();
    expect(client.byok).toBeDefined();
  });

  it("exports SDK_VERSION", () => {
    expect(SDK_VERSION).toMatch(/^\d+\.\d+\.\d+/);
  });

  it("attaches Authorization Bearer header", async () => {
    const { client, calls } = makeClient([{ status: 200, json: { account_id: "a_1", kind: "email", status: "active", tier: "free", balance_usd: 0, created_at: "" } }]);
    await client.account.get();
    expect(calls.length).toBe(1);
    expect(calls[0]?.headers["authorization"]).toBe("Bearer ifr_sk_test_abc123");
    expect(calls[0]?.headers["x-infrai-client-lang"]).toBe("ts");
  });

  it("attaches X-Infrai-Request-Id to every call", async () => {
    const { client, calls } = makeClient([{ status: 200, json: {} }]);
    await client.account.get();
    expect(calls[0]?.headers["x-infrai-request-id"]).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("ErrorCodes is a closed set", () => {
    expect(ErrorCodes.length).toBeGreaterThan(200);
    expect(ErrorCodes.includes("INVALID_ARGUMENT")).toBe(true);
    expect(ErrorCodes.includes("INTERNAL_ERROR")).toBe(true);
  });
});
