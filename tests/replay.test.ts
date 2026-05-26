/**
 * Fixture replay tests (RCFIX-6 Agent 6, GAP-B) — TypeScript SDK.
 *
 * Runs the SSOT `infrai-spec/fixtures/replay/*.json` through the gateway-client
 * replay runner and asserts the masked canonical result matches the shared
 * `expected_canonical_result` byte-for-byte (TS-surfaced subset).
 */
import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import {
  runFixture,
  canonicalForFixture,
  MASKED_METADATA_KEYS,
  type ReplayFixture,
} from "../src/testing/replay.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
// tests/ -> typescript/ -> infrai-sdk-packages/ -> repo root
const REPO_ROOT = join(__dirname, "..", "..", "..");
const FIXTURE_DIR = join(REPO_ROOT, "infrai-spec", "fixtures", "replay");

function loadFixtures(): { name: string; fixture: ReplayFixture }[] {
  if (!existsSync(FIXTURE_DIR)) return [];
  return readdirSync(FIXTURE_DIR)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((name) => ({
      name,
      fixture: JSON.parse(readFileSync(join(FIXTURE_DIR, name), "utf-8")) as ReplayFixture,
    }));
}

const FIXTURES = loadFixtures();

describe("replay runner (TS, gateway-client)", () => {
  it("finds the SSOT replay fixtures", () => {
    expect(existsSync(FIXTURE_DIR)).toBe(true);
    expect(FIXTURES.length).toBeGreaterThan(0);
  });

  for (const { name, fixture } of FIXTURES) {
    it(`byte-exact: ${name}`, async () => {
      const outcome = await runFixture(fixture);
      expect(outcome.ok, `${name}: ${outcome.reason}\nexpected=${outcome.expected}\nactual=${outcome.actual}`).toBe(true);
    });
  }

  it("masks volatile metadata fields", async () => {
    const f = FIXTURES.find((x) => x.name === "chat_basic_openai.json")!;
    const canonical = await canonicalForFixture(f.fixture);
    const meta = canonical.metadata as Record<string, unknown>;
    for (const masked of MASKED_METADATA_KEYS) {
      expect(masked in meta, `masked field ${masked} leaked`).toBe(false);
    }
    expect(meta.vendor).toBe("openai");
    expect(meta.entry_form).toBe("sdk");
  });

  it("produces expected content end-to-end", async () => {
    const f = FIXTURES.find((x) => x.name === "chat_basic_openai.json")!;
    const canonical = await canonicalForFixture(f.fixture);
    expect(canonical.content).toBe("world");
    expect(canonical.finish_reason).toBe("stop");
    expect((canonical.usage as Record<string, unknown>).total_tokens).toBe(15);
  });

  it("detects a deliberately-wrong expectation (negative test)", async () => {
    const bad: ReplayFixture = {
      capability: "ai.chat",
      request: { messages: "hi", vendor: "openai", vendor_region: "western" },
      gateway_response: {
        content: "world",
        finish_reason: "stop",
        usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15, cached_tokens: 0 },
        metadata: { vendor: "openai", vendor_region: "western", markup_pct: 0.05, cache_layer: "none", entry_form: "sdk" },
      },
      expected_canonical_result: { content: "WRONG", finish_reason: "stop" },
    };
    const outcome = await runFixture(bad);
    expect(outcome.ok).toBe(false);
  });
});
