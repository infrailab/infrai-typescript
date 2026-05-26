import { describe, it, expect } from "vitest";
import { makeClient } from "../_mock.js";

describe("sms", () => {
  it("send POSTs message", async () => {
    const { client, calls } = makeClient([{ status: 200, json: { sms_id: "s_1", to: "+1", state: "queued", vendor: "twilio", segments: 1, created_at: "" } }]);
    await client.sms.send({ to: "+15551234567", body: "hi" });
    expect(calls[0]?.url).toContain("/v1/sms/send");
  });

  it("status GETs by id", async () => {
    const { client, calls } = makeClient([{ status: 200, json: { sms_id: "s_1", to: "+1", state: "delivered", vendor: "twilio", segments: 1, created_at: "" } }]);
    await client.sms.status("s_1");
    expect(calls[0]?.method).toBe("GET");
  });

  it("INVALID_PHONE_NUMBER mapped", async () => {
    const { client } = makeClient([{ status: 400, json: { error: { code: "INVALID_PHONE_NUMBER", message: "" } } }]);
    await expect(client.sms.send({ to: "bad", body: "x" })).rejects.toMatchObject({ code: "INVALID_PHONE_NUMBER" });
  });
});
