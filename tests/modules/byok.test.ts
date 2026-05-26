import { describe, it, expect } from "vitest";
import { makeClient } from "../_mock.js";

describe("byok", () => {
  it("register POSTs", async () => {
    const { client, calls } = makeClient([{ status: 200, json: { byok_id: "bk_1", provider: "openai", alias: "main", state: "active", created_at: "" } }]);
    await client.byok.register({ provider: "openai", alias: "main", credentials: { api_key: "sk-xxx" } });
    expect(calls[0]?.url).toContain("/v1/byok");
    expect(calls[0]?.headers["idempotency-key"]).toBeDefined();
  });

  it("list returns items", async () => {
    const { client } = makeClient([{ status: 200, json: { items: [] } }]);
    const r = await client.byok.list();
    expect(r.items).toEqual([]);
  });

  it("test endpoint posts", async () => {
    const { client, calls } = makeClient([{ status: 200, json: { ok: true, latency_ms: 120 } }]);
    await client.byok.test("bk_1");
    expect(calls[0]?.url).toContain("/v1/byok/bk_1/test");
  });

  it("BYOK_PROVIDER_INVALID mapped", async () => {
    const { client } = makeClient([{ status: 400, json: { error: { code: "BYOK_PROVIDER_INVALID", message: "" } } }]);
    await expect(client.byok.register({ provider: "nope", alias: "x", credentials: {} })).rejects.toMatchObject({ code: "BYOK_PROVIDER_INVALID" });
  });
});
