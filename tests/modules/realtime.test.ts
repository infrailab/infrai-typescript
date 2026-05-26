import { describe, it, expect } from "vitest";
import { makeClient } from "../_mock.js";

describe("realtime", () => {
  it("token POSTs", async () => {
    const { client, calls } = makeClient([{ status: 200, json: { token: "rt_x", client_id: "c_1", expires_at: "", endpoint: "wss://r" } }]);
    const t = await client.realtime.token({ channels: ["room:1"], capabilities: ["publish", "subscribe"] });
    expect(t.token).toBe("rt_x");
    expect(calls[0]?.url).toContain("/v1/realtime/token");
  });

  it("publish includes Idempotency-Key", async () => {
    const { client, calls } = makeClient([{ status: 200, json: { message_id: "m_1" } }]);
    await client.realtime.publish({ channel: "room:1", event: "msg", data: { text: "hi" } });
    expect(calls[0]?.headers["idempotency-key"]).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("REALTIME_TOKEN_EXPIRED mapped", async () => {
    const { client } = makeClient([{ status: 401, json: { error: { code: "REALTIME_TOKEN_EXPIRED", message: "" } } }]);
    await expect(client.realtime.token({})).rejects.toMatchObject({ code: "REALTIME_TOKEN_EXPIRED" });
  });
});
