import { describe, it, expect } from "vitest";
import { makeClient } from "../_mock.js";

describe("account", () => {
  it("balance GETs", async () => {
    const { client, calls } = makeClient([{ status: 200, json: { balance_usd: 9.99, currency: "USD" } }]);
    const b = await client.account.balance();
    expect(b.balance_usd).toBe(9.99);
    expect(calls[0]?.method).toBe("GET");
  });

  it("topup POSTs with Idempotency-Key", async () => {
    const { client, calls } = makeClient([{ status: 200, json: { topup_id: "tp_1", amount_usd: 10, state: "succeeded" } }]);
    await client.account.topup({ amount_usd: 10 });
    expect(calls[0]?.headers["idempotency-key"]).toBeDefined();
  });

  it("INSUFFICIENT_CREDIT 402 maps cleanly", async () => {
    const { client } = makeClient([{ status: 402, json: { error: { code: "INSUFFICIENT_CREDIT", message: "" } } }]);
    await expect(client.account.balance()).rejects.toMatchObject({ code: "INSUFFICIENT_CREDIT", httpStatus: 402 });
  });

  it("tier.upgrade posts target_tier", async () => {
    const { client, calls } = makeClient([{ status: 200, json: { account_id: "a_1", kind: "email", status: "active", tier: "pro", balance_usd: 0, created_at: "" } }]);
    await client.account.tier.upgrade("pro");
    const body = JSON.parse(calls[0]?.body ?? "{}");
    expect(body.target_tier).toBe("pro");
  });
});
