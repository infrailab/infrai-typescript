import { describe, it, expect } from "vitest";
import { makeClient } from "../_mock.js";
import { hmacSha256, constantTimeEquals } from "../../src/modules/scheduling.js";

describe("job.cron", () => {
  it("create POSTs to /v1/scheduling/cron with Idempotency-Key", async () => {
    const { client, calls } = makeClient([{ status: 200, json: { cron_id: "cr_1", name: "n", schedule: "* * * * *", url: "u", enabled: true } }]);
    await client.job.cron.create({ name: "n", schedule: "* * * * *", url: "https://x" });
    expect(calls[0]?.url).toContain("/v1/scheduling/cron");
    expect(calls[0]?.headers["idempotency-key"]).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("run.list passes filters", async () => {
    const { client, calls } = makeClient([{ status: 200, json: { items: [] } }]);
    await client.job.run.list({ state: "succeeded", limit: 5 });
    expect(calls[0]?.url).toContain("state=succeeded");
    expect(calls[0]?.url).toContain("limit=5");
  });

  it("404 NOT_FOUND maps to error", async () => {
    const { client } = makeClient([{ status: 404, json: { error: { code: "MODULE_NOT_FOUND", message: "" } } }]);
    await expect(client.job.cron.get("cr_404")).rejects.toMatchObject({ code: "MODULE_NOT_FOUND" });
  });
});

describe("webhook signature helpers", () => {
  it("constantTimeEquals same length", () => {
    expect(constantTimeEquals("abc", "abc")).toBe(true);
    expect(constantTimeEquals("abc", "abd")).toBe(false);
    expect(constantTimeEquals("a", "ab")).toBe(false);
  });

  it("hmacSha256 stable", async () => {
    const a = await hmacSha256("secret", "payload");
    const b = await hmacSha256("secret", "payload");
    expect(a).toBe(b);
    expect(a).toMatch(/^[0-9a-f]{64}$/);
  });

  it("infrai verifier accepts matching signature", async () => {
    const { client } = makeClient([]);
    const secret = "shhh";
    const payload = '{"event":"ok"}';
    const expected = await hmacSha256(secret, payload);
    const result = await client.job.verify.infrai({ payload, signature: "sha256=" + expected, secret });
    expect(result.valid).toBe(true);
  });
});
