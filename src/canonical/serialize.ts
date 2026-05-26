/**
 * Byte-exact canonical JSON serializer.
 *
 * MUST produce identical output to the Python reference:
 *   json.dumps(obj, sort_keys=True, separators=(",", ":"),
 *              ensure_ascii=False) + "\n"
 *
 * Algorithm (recursive, deterministic):
 *   - object → keys sorted by Unicode codepoint (ascending), no whitespace
 *   - array  → element-wise, no whitespace
 *   - string → JSON.stringify-quoted (RFC 8259), unicode pass-through
 *   - number → toString (matches Python json for ints; floats: see notes)
 *   - bigint → toString (no "n" suffix); REQUIRED for int64 values
 *   - bool   → "true" / "false"
 *   - null   → "null"
 *   - undefined → treated as absent if a value, else "null"
 *
 * Output always ends with a single LF (\n).
 *
 * INT64 PRECISION (important):
 *   JavaScript Numbers are IEEE-754 doubles and can only safely represent
 *   integers up to 2^53 - 1 (`Number.MAX_SAFE_INTEGER`). For int64 fields
 *   (Python/Go/Rust/Java preserve full int64 precision), callers MUST pass
 *   `BigInt` values, e.g.:
 *
 *     canonicalSerialize({ user_id: 9223372036854775807n })
 *
 *   Passing a Number whose magnitude exceeds `Number.MAX_SAFE_INTEGER`
 *   throws `InfraiError({ code: "INVALID_ARGUMENT" })` because the value
 *   has already silently lost precision before reaching the serializer.
 *
 * Notes on floats: Python and JS both follow IEEE-754 double precision and
 * use shortest round-trip representation. For typical SDK payloads (object
 * field values such as cost_usd), JS Number.prototype.toString matches
 * Python's json output byte-for-byte. For edge-case floats that differ
 * (e.g. 1e-7), pass strings.
 */
import { InfraiError } from "../errors/index.js";

export function canonicalSerialize(obj: unknown): Uint8Array {
  const text = canonicalString(obj) + "\n";
  return new TextEncoder().encode(text);
}

export function canonicalString(obj: unknown): string {
  return stringify(obj);
}

export async function canonicalHash(obj: unknown): Promise<string> {
  const bytes = canonicalSerialize(obj);
  // Use Web Crypto when available (Node 20+, browsers, Edge, Bun, Deno).
  const cryptoObj = (globalThis as { crypto?: Crypto }).crypto;
  if (cryptoObj?.subtle) {
    const digest = await cryptoObj.subtle.digest("SHA-256", bytes as unknown as ArrayBuffer);
    return bufToHex(new Uint8Array(digest));
  }
  // Last-resort Node fallback (very old Node without WebCrypto).
  // We avoid require() to stay zero-dep at runtime.
  throw new Error("crypto.subtle unavailable; please use Node 20+ / Bun / Deno");
}

function stringify(value: unknown): string {
  if (value === null || value === undefined) return "null";
  const t = typeof value;
  if (t === "boolean") return value ? "true" : "false";
  if (t === "number") {
    const n = value as number;
    if (!Number.isFinite(n)) {
      throw new Error("canonicalSerialize: NaN / Infinity not allowed");
    }
    // Detect integer Numbers outside the safe-integer range: their decimal
    // string representation has already lost precision relative to what
    // Python/Go/Rust/Java would emit for the same int64. Refuse rather
    // than silently produce a drifted hash.
    if (Number.isInteger(n) && Math.abs(n) > Number.MAX_SAFE_INTEGER) {
      throw new InfraiError({
        code: "INVALID_ARGUMENT",
        message:
          "integer overflow Number.MAX_SAFE_INTEGER; use BigInt for int64 values",
      });
    }
    return formatNumber(n);
  }
  if (t === "string") return JSON.stringify(value);
  if (t === "bigint") return (value as bigint).toString();
  if (Array.isArray(value)) {
    return "[" + value.map(stringify).join(",") + "]";
  }
  if (t === "object") {
    const obj = value as Record<string, unknown>;
    const keys = Object.keys(obj).sort();
    const parts: string[] = [];
    for (const k of keys) {
      const v = obj[k];
      if (v === undefined) continue; // mirror json: drop undefined keys
      parts.push(JSON.stringify(k) + ":" + stringify(v));
    }
    return "{" + parts.join(",") + "}";
  }
  throw new Error(`canonicalSerialize: unsupported type ${t}`);
}

/**
 * Format a JS number to match Python's `json.dumps` of an int or float.
 * - Integers (safe range) render without decimal point.
 * - Floats use shortest round-trip via Number.prototype.toString.
 */
function formatNumber(n: number): string {
  if (Number.isInteger(n) && Number.isSafeInteger(n)) {
    return n.toString();
  }
  return n.toString();
}

function bufToHex(buf: Uint8Array): string {
  let s = "";
  for (let i = 0; i < buf.length; i++) {
    const hex = (buf[i] as number).toString(16);
    s += hex.length === 1 ? "0" + hex : hex;
  }
  return s;
}
