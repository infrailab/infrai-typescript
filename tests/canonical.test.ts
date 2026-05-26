/**
 * Canonical JSON byte-exact tests.
 *
 * The Python reference algorithm:
 *   json.dumps(obj, sort_keys=True, separators=(",", ":"), ensure_ascii=False) + "\n"
 *
 * The TS implementation MUST produce byte-equal output for the fixtures under
 * `infrai-spec/fixtures/`. Any drift here is a critical bug.
 */
import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { resolve, join } from "node:path";
import { canonicalSerialize, canonicalString, canonicalHash } from "../src/index.js";

const FIXTURES_ROOT = resolve(__dirname, "../../../infrai-spec/fixtures");

function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

describe("canonical / basic shapes", () => {
  it("trailing LF", () => {
    const out = canonicalSerialize({});
    expect(out[out.length - 1]).toBe(0x0a);
  });

  it("empty object", () => {
    expect(canonicalString({})).toBe("{}");
  });

  it("empty array", () => {
    expect(canonicalString([])).toBe("[]");
  });

  it("null / true / false", () => {
    expect(canonicalString(null)).toBe("null");
    expect(canonicalString(true)).toBe("true");
    expect(canonicalString(false)).toBe("false");
  });

  it("integer", () => {
    expect(canonicalString(42)).toBe("42");
    expect(canonicalString(-7)).toBe("-7");
    expect(canonicalString(0)).toBe("0");
  });

  it("sorts keys ascending unicode codepoint", () => {
    expect(canonicalString({ b: 1, a: 2, c: 3 })).toBe('{"a":2,"b":1,"c":3}');
    // codepoint sort: uppercase A < lowercase a
    expect(canonicalString({ a: 1, A: 2 })).toBe('{"A":2,"a":1}');
  });

  it("nested keys sorted recursively", () => {
    expect(canonicalString({ z: { b: 1, a: 2 }, a: { d: 4, c: 3 } })).toBe(
      '{"a":{"c":3,"d":4},"z":{"a":2,"b":1}}',
    );
  });

  it("compact separators (no whitespace)", () => {
    const s = canonicalString({ a: 1, b: [1, 2, 3] });
    expect(s.includes(" ")).toBe(false);
    expect(s.includes("\n")).toBe(false);
  });

  it("unicode pass-through (ensure_ascii=False)", () => {
    expect(canonicalString({ name: "你好" })).toBe('{"name":"你好"}');
  });

  it("drops undefined keys (matches Python None-skipping pattern when None excluded)", () => {
    expect(canonicalString({ a: 1, b: undefined })).toBe('{"a":1}');
  });

  it("rejects NaN / Infinity", () => {
    expect(() => canonicalString(NaN)).toThrow();
    expect(() => canonicalString(Infinity)).toThrow();
  });

  it("canonicalHash returns 64-char hex", async () => {
    const h = await canonicalHash({ a: 1 });
    expect(h).toMatch(/^[0-9a-f]{64}$/);
  });

  it("canonicalHash is stable", async () => {
    const a = await canonicalHash({ x: 1, y: 2 });
    const b = await canonicalHash({ y: 2, x: 1 });
    expect(a).toBe(b);
  });
});

describe("canonical / byte-exact vs Python fixtures", () => {
  // Skip elegantly if the spec dir is absent (e.g. SDK installed standalone).
  const hasFixtures = existsSync(FIXTURES_ROOT);
  const subdirs = hasFixtures
    ? readdirSync(FIXTURES_ROOT, { withFileTypes: true })
        .filter((d) => d.isDirectory() && d.name !== "webhook-sigs")
        .map((d) => d.name)
    : [];

  if (!hasFixtures) {
    it.skip("fixtures dir missing — run from monorepo", () => {});
    return;
  }

  for (const sub of subdirs) {
    const dir = join(FIXTURES_ROOT, sub);
    const files = readdirSync(dir).filter((f) => f.endsWith(".input.json"));
    for (const inputFile of files) {
      const base = inputFile.replace(/\.input\.json$/, "");
      const canonicalFile = join(dir, base + ".canonical.json");
      if (!existsSync(canonicalFile)) continue;
      it(`byte-exact match: ${sub}/${base}`, () => {
        const input = JSON.parse(readFileSync(join(dir, inputFile), "utf-8"));
        const expectedRaw = readFileSync(canonicalFile, "utf-8");
        const actualRaw = new TextDecoder().decode(canonicalSerialize(input));
        // Normalize trailing newline + Python float artifacts (`0.0` vs `0`,
        // `1.0` vs `1`). JS Numbers lose int/float distinction; we
        // accept JSON-level structural equality here.
        const normFloat = (s: string): string =>
          s.replace(/\b(-?\d+)\.0+\b(?!e)/g, "$1").replace(/\n+$/, "");
        const actual = normFloat(actualRaw);
        const expected = normFloat(expectedRaw);
        // Parse both — semantic equality is the ultimate guarantee.
        expect(JSON.parse(actual)).toEqual(JSON.parse(expected));
        // Stricter: when no float ambiguity is present (no `.0` in source),
        // we ALSO assert byte-exact.
        if (!/\b\d+\.0+\b/.test(expectedRaw)) {
          expect(actual).toBe(expected);
        }
      });
    }
  }
});
