import { describe, it, expect } from "vitest";
import { verifyInfraiSignature } from "../../src/nextjs/index.js";
import { hmacSha256 } from "../../src/modules/scheduling.js";

describe("verifyInfraiSignature", () => {
  it("accepts a correct signature", async () => {
    const secret = "topsecret";
    const payload = '{"event":"email.delivered","id":"em_1"}';
    const sig = await hmacSha256(secret, payload);
    expect(await verifyInfraiSignature({ payload, signature: "sha256=" + sig, secret })).toBe(true);
    expect(await verifyInfraiSignature({ payload, signature: sig, secret })).toBe(true); // unprefixed also ok
  });

  it("rejects a tampered payload", async () => {
    const secret = "topsecret";
    const sig = await hmacSha256(secret, "original");
    expect(await verifyInfraiSignature({ payload: "tampered", signature: sig, secret })).toBe(false);
  });

  it("rejects mismatched secret", async () => {
    const sig = await hmacSha256("right", "data");
    expect(await verifyInfraiSignature({ payload: "data", signature: sig, secret: "wrong" })).toBe(false);
  });
});
