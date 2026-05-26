/**
 * Cross-language wire-protocol contract for idempotency.
 *
 * Per the SSOT gateway wire contract (infrai-spec/gateway/contract.yaml §3,
 * which adjudicates TS OBS-1): the idempotency key is sent ON THE HEADER ONLY
 * and MUST NOT appear in the JSON body — otherwise the content_hash
 * (sha256(canonical(body − idempotency_key))) becomes self-referential and
 * diverges across SDKs.
 *
 *   - HTTP header  : "Idempotency-Key"  (RFC-style, hyphenated) — the wire carrier
 *   - Body field   : ABSENT (stripped before canonical serialization)
 *   - TS local name: "idempotencyKey"   (camelCase, language idiom)
 */
import { describe, it, expect } from "vitest";
import { makeClient } from "./_mock.js";

describe("idempotency wire contract", () => {
  it("HTTP header is 'Idempotency-Key' on writes", async () => {
    const { client, calls } = makeClient([
      { status: 200, json: { topup_id: "tp_1", amount_usd: 10, state: "succeeded" } },
    ]);
    await client.account.topup({ amount_usd: 10, idempotency_key: "k-1" });
    // _mock lower-cases header keys for comparison.
    expect(calls[0]?.headers["idempotency-key"]).toBe("k-1");
    // Sanity-check: no alternate spellings leaked through.
    expect(calls[0]?.headers["idempotencykey"]).toBeUndefined();
    expect(calls[0]?.headers["idempotency_key"]).toBeUndefined();
  });

  it("idempotency_key is NOT in the body (header-only, OBS-1 / contract §3)", async () => {
    const { client, calls } = makeClient([
      { status: 200, json: { topup_id: "tp_2", amount_usd: 5, state: "succeeded" } },
    ]);
    await client.account.topup({ amount_usd: 5, idempotency_key: "wire-key-xyz" });
    const body = JSON.parse(calls[0]?.body ?? "{}");
    // Stripped from the body entirely...
    expect(body.idempotency_key).toBeUndefined();
    expect(body.idempotencyKey).toBeUndefined();
    expect(body.IdempotencyKey).toBeUndefined();
    // ...and surfaced as the header instead.
    expect(calls[0]?.headers["idempotency-key"]).toBe("wire-key-xyz");
  });
});
