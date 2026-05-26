import { describe, it, expect } from "vitest";
import { makeClient } from "../_mock.js";

describe("email", () => {
  it("send returns EmailRecord", async () => {
    const { client, calls } = makeClient([
      { status: 200, json: { email_id: "em_1", state: "queued", to: ["a@b"], subject: "hi", vendor: "ses", created_at: "" } },
    ]);
    const r = await client.email.send({ to: "a@b", subject: "hi", text: "body" });
    expect(r.email_id).toBe("em_1");
    expect(calls[0]?.headers["idempotency-key"]).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("get GETs by email_id", async () => {
    const { client, calls } = makeClient([{ status: 200, json: { email_id: "em_2", state: "delivered", to: [], subject: "", vendor: "", created_at: "" } }]);
    await client.email.get("em_2");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toContain("/v1/email/em_2");
  });

  it("list passes query string", async () => {
    const { client, calls } = makeClient([{ status: 200, json: { items: [] } }]);
    await client.email.list({ state: "queued", limit: 10 });
    expect(calls[0]?.url).toContain("state=queued");
    expect(calls[0]?.url).toContain("limit=10");
  });

  it("403 → InfraiError carrying code", async () => {
    const { client } = makeClient([{ status: 403, json: { error: { code: "DOMAIN_NOT_VERIFIED", message: "" } } }]);
    await expect(client.email.send({ to: "a@b", subject: "x" })).rejects.toMatchObject({ code: "DOMAIN_NOT_VERIFIED" });
  });
});
