import { describe, it, expect } from "vitest";
import { makeClient } from "../_mock.js";

describe("captcha", () => {
  it("verify POSTs token", async () => {
    const { client, calls } = makeClient([{ status: 200, json: { valid: true, score: 0.9, vendor: "turnstile" } }]);
    const r = await client.captcha.verify({ token: "tk", vendor: "turnstile" });
    expect(r.valid).toBe(true);
    expect(calls[0]?.url).toContain("/v1/captcha/verify");
  });

  it("CAPTCHA_TOKEN_EXPIRED mapped", async () => {
    const { client } = makeClient([{ status: 400, json: { error: { code: "CAPTCHA_TOKEN_EXPIRED", message: "" } } }]);
    await expect(client.captcha.verify({ token: "old" })).rejects.toMatchObject({ code: "CAPTCHA_TOKEN_EXPIRED" });
  });

  it("widget returns html", async () => {
    const { client } = makeClient([{ status: 200, json: { html: "<div></div>", script_url: "https://x" } }]);
    const r = await client.captcha.widget({ vendor: "hcaptcha" });
    expect(r.html).toContain("<div");
  });
});
