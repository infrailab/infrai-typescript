import { describe, it, expect } from "vitest";
import { makeClient } from "../_mock.js";

describe("billing", () => {
  it("charge POSTs with Idempotency-Key", async () => {
    const { client, calls } = makeClient([{ status: 200, json: { charge_id: "ch_1", amount: 1000, currency: "USD", state: "succeeded" } }]);
    await client.billing.charge({ amount: 1000, currency: "USD" });
    expect(calls[0]?.headers["idempotency-key"]).toBeDefined();
  });

  it("refund POSTs", async () => {
    const { client } = makeClient([{ status: 200, json: { refund_id: "rf_1", charge_id: "ch_1", amount: 1000, state: "succeeded" } }]);
    const r = await client.billing.refund({ charge_id: "ch_1" });
    expect(r.state).toBe("succeeded");
  });

  it("BILLING_PAYMENT_METHOD_DECLINED mapped", async () => {
    const { client } = makeClient([{ status: 402, json: { error: { code: "BILLING_PAYMENT_METHOD_DECLINED", message: "" } } }]);
    await expect(client.billing.charge({ amount: 1, currency: "USD" })).rejects.toMatchObject({ code: "BILLING_PAYMENT_METHOD_DECLINED" });
  });
});
