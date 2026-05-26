/**
 * Canonical JSON BigInt handling — int64 precision must survive serialization.
 *
 * JS Number is IEEE-754 double; it can only safely represent integers
 * up to 2^53 - 1. To match the Python/Go/Rust/Java SDKs for full int64
 * values, callers must pass `BigInt`. This test pins down the contract:
 *
 *   - BigInt(9223372036854775807n) → "9223372036854775807" (no "n" suffix)
 *   - Number(2 ** 53) (i.e. unsafe-large) → throws INVALID_ARGUMENT
 *   - small / zero / negative BigInts round-trip correctly
 *   - mixed BigInt + Number objects serialize correctly
 */
import { describe, it, expect } from "vitest";
import { canonicalString } from "../src/index.js";
import { InfraiError } from "../src/errors/index.js";

describe("canonical / bigint precision", () => {
  it("int64_max BigInt renders without precision loss", () => {
    // 9223372036854775807 == 2^63 - 1; Number loses ~1000 of precision here.
    const v = 9223372036854775807n;
    expect(canonicalString(v)).toBe("9223372036854775807");
  });

  it("integer Number above MAX_SAFE_INTEGER throws InfraiError(INVALID_ARGUMENT)", () => {
    // 2 ** 53 == 9007199254740992 — exactly one past Number.MAX_SAFE_INTEGER.
    // At this point the Number representation has already lost precision so
    // we refuse rather than emit a hash that drifts from Python/Go/Rust/Java.
    const unsafe = 2 ** 53;
    let err: unknown = null;
    try {
      canonicalString(unsafe);
    } catch (e) {
      err = e;
    }
    expect(err).toBeInstanceOf(InfraiError);
    expect((err as InfraiError).code).toBe("INVALID_ARGUMENT");
    expect((err as InfraiError).message).toMatch(/BigInt/);
  });

  it("zero BigInt renders as \"0\"", () => {
    expect(canonicalString(0n)).toBe("0");
  });

  it("int64_min BigInt renders without precision loss", () => {
    // -9223372036854775808 == -2^63; minimum signed int64.
    const v = -9223372036854775808n;
    expect(canonicalString(v)).toBe("-9223372036854775808");
  });

  it("object with mixed BigInt + safe Number serializes correctly", () => {
    const obj = { a: 123n, b: 456 };
    // Keys sort a < b; both render as bare integers.
    expect(canonicalString(obj)).toBe('{"a":123,"b":456}');
  });
});
