import { describe, it, expect } from "vitest";
import { makeClient } from "../_mock.js";

describe("publicUrl", () => {
  it("create POSTs and returns record", async () => {
    const { client, calls } = makeClient([{ status: 200, json: { url_id: "u_1", url: "https://x.tun.infrai.com", subdomain: "x", state: "active", created_at: "" } }]);
    const r = await client.publicUrl.create({ subdomain: "x", port: 8080 });
    expect(r.url_id).toBe("u_1");
    expect(calls[0]?.headers["idempotency-key"]).toBeDefined();
  });

  it("claim posts to claim endpoint", async () => {
    const { client, calls } = makeClient([{ status: 200, json: { url_id: "u_1", url: "u", subdomain: "x", state: "claimed", created_at: "" } }]);
    await client.publicUrl.claim("u_1");
    expect(calls[0]?.url).toContain("/v1/public-url/u_1/claim");
  });

  it("409 SUBDOMAIN_TAKEN error", async () => {
    const { client } = makeClient([{ status: 409, json: { error: { code: "SUBDOMAIN_TAKEN", message: "" } } }]);
    await expect(client.publicUrl.create({ subdomain: "taken" })).rejects.toMatchObject({ code: "SUBDOMAIN_TAKEN" });
  });
});
