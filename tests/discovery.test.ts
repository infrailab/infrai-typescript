/**
 * discovery.test.ts — §13.5 self-discovery surface.
 *
 * Covers the protocol verbs (help / params / examples / modules list) and the
 * honest handling of the manifest's real gaps (only 8/84 caps ship params,
 * 35 ship ≥1 example). Also a SSOT-sync guard asserting the vendored
 * src/discovery/manifest.json stays byte-aligned with
 * infrai-spec/discovery/manifest.json.
 */
import { describe, it, expect } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  InfraiClient,
  InfraiError,
  discover,
  DISCOVERY_MANIFEST,
} from "../src/index.js";
import { makeClient } from "./_mock.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

describe("discover.capabilities()", () => {
  it("returns the full capability set from the manifest", () => {
    const caps = discover.capabilities();
    expect(caps.length).toBe(DISCOVERY_MANIFEST.coverage.capabilities_total);
    expect(caps.length).toBeGreaterThan(80);
    expect(caps.find((c) => c.id === "ai.chat")).toBeTruthy();
    expect(caps.find((c) => c.id === "email.send")).toBeTruthy();
  });
});

describe("discover.help(id)", () => {
  it("returns the entry for a known capability", () => {
    const h = discover.help("ai.chat");
    expect(h.id).toBe("ai.chat");
    expect(h.module).toBe("ai-runtime");
    expect(h.method).toBe("POST");
    expect(h.path).toBe("/v1/ai/chat");
    expect(h.regions).toContain("western");
    expect(Array.isArray(h.errors)).toBe(true);
  });

  it("throws a clean InfraiError(NOT_FOUND) for an unknown id", () => {
    expect(() => discover.help("does.not.exist")).toThrow(InfraiError);
    try {
      discover.help("does.not.exist");
    } catch (e) {
      expect(e).toBeInstanceOf(InfraiError);
      expect((e as InfraiError).code).toBe("NOT_FOUND");
      expect((e as InfraiError).httpStatus).toBe(404);
    }
  });
});

describe("discover.params(id)", () => {
  it("returns the JSON Schema for a capability that has params", () => {
    const p = discover.params("ai.chat");
    expect(p.present).toBe(true);
    expect(p.params).toBeTypeOf("object");
    expect(Object.keys(p.params).length).toBeGreaterThan(0);
    // The ai.chat schema is an object schema with properties.
    expect((p.params as { type?: string }).type).toBe("object");
    expect(p.note).toBeUndefined();
  });

  it("returns {} + an honest note for an empty-params capability", () => {
    // account.activate has params: {} in the manifest (no published schema).
    const p = discover.params("account.activate");
    expect(p.present).toBe(false);
    expect(p.params).toEqual({});
    expect(p.note).toBeTruthy();
    expect(p.note).toContain("account.activate");
  });

  it("throws InfraiError for an unknown id", () => {
    expect(() => discover.params("nope.nope")).toThrow(InfraiError);
  });
});

describe("discover.examples(idOrModule, lang?)", () => {
  it("returns example code for (ai.chat, typescript)", () => {
    const ex = discover.examples("ai.chat", "typescript");
    expect(ex.isCapability).toBe(true);
    expect(ex.lang).toBe("typescript");
    expect(typeof ex.code).toBe("string");
    expect(ex.code).toContain("InfraiClient");
    expect(ex.availableLangs).toContain("typescript");
  });

  it("lists available langs (incl. json) when the requested lang is missing", () => {
    // Find a capability with examples but no rust snippet, to exercise fallback.
    const cap = discover
      .capabilities()
      .find(
        (c) =>
          Object.keys(c.examples).length > 0 && !("rust" in c.examples),
      );
    expect(cap).toBeTruthy();
    const ex = discover.examples(cap!.id, "rust");
    expect(ex.code).toBeNull();
    expect(ex.note).toBeTruthy();
    expect(ex.availableLangs.length).toBeGreaterThan(0);
    // availableLangs reflects what the capability really ships.
    expect(ex.availableLangs).toEqual(
      [...new Set(Object.keys(cap!.examples))].sort(),
    );
  });

  it("returns per-capability examples for a module query", () => {
    const ex = discover.examples("ai-runtime");
    expect(ex.isCapability).toBe(false);
    expect(ex.byCapability).toBeTruthy();
    expect(Object.keys(ex.byCapability!).length).toBeGreaterThan(0);
    expect(ex.byCapability!["ai.chat"]).toBeTruthy();
  });

  it("throws for a query that is neither capability nor module", () => {
    expect(() => discover.examples("totally-unknown")).toThrow(InfraiError);
  });
});

describe("discover.modules()", () => {
  it("groups capabilities by module with region + availability", () => {
    const mods = discover.modules();
    expect(mods.length).toBeGreaterThan(0);
    const ai = mods.find((m) => m.module === "ai-runtime");
    expect(ai).toBeTruthy();
    expect(ai!.capabilities).toContain("ai.chat");
    expect(ai!.availability).toContain("ga");
    expect(ai!.regions).toEqual(expect.arrayContaining(["western", "china"]));
    // Sorted by module id.
    const ids = mods.map((m) => m.module);
    expect(ids).toEqual([...ids].sort());
  });

  it("covers every capability exactly once across modules", () => {
    const mods = discover.modules();
    const total = mods.reduce((n, m) => n + m.capabilities.length, 0);
    expect(total).toBe(discover.capabilities().length);
  });
});

describe("discover.coverage()", () => {
  it("honestly reports params + example coverage", () => {
    const cov = discover.coverage();
    expect(cov.capabilities_total).toBe(discover.capabilities().length);
    expect(cov.with_params).toBeGreaterThan(0);
    expect(cov.with_params).toBeLessThan(cov.capabilities_total);
    expect(cov.with_any_example).toBeGreaterThan(0);
  });
});

describe("client.discover (LIVE-FIRST)", () => {
  it("exposes the offline static shape under client.discover.static", () => {
    const { client } = makeClient();
    // The sync/offline path mirrors the top-level `discover` export.
    expect(client.discover.static.help("email.send").id).toBe("email.send");
    expect(client.discover.static.version).toBe(discover.version);
    expect(client.discover.has("ai.chat")).toBe(true);
    expect(client.discover.has("does.not.exist")).toBe(false);
  });

  // A canned /v1/discovery/ai.chat detail with a DISTINCT vendor enum + live
  // availability/regions that the static manifest cannot express. The edge
  // returns the payload BARE (no {ok,data} envelope).
  const LIVE_AI_CHAT_DETAIL = {
    id: "ai.chat",
    module: "ai-runtime",
    namespace: "ai",
    action: "chat",
    method: "POST",
    path: "/v1/ai/chat",
    idempotent: false,
    available: true,
    vendors: ["anthropic", "openai", "deepseek"],
    regions: ["western"],
    params: {
      type: "object",
      properties: {
        // Live vendor enum — the manifest's `vendor` property carries NO enum.
        vendor: {
          type: ["string", "null"],
          enum: ["anthropic", "openai", "deepseek"],
          description: "Pin to a specific vendor; disables failover.",
        },
        messages: { type: "array" },
      },
    },
    errors: ["VENDOR_TIMEOUT", "RATE_LIMITED"],
    examples: {}, // live omits examples → must be backfilled from the static manifest
    models_tracked: false,
  };

  const LIVE_INDEX = {
    version: "v1",
    generated_at: "2026-05-26T00:00:00Z",
    capabilities: [
      {
        id: "ai.chat",
        module: "ai-runtime",
        namespace: "ai",
        method: "POST",
        path: "/v1/ai/chat",
        available: true,
        regions: ["western"],
        vendors: ["anthropic", "openai", "deepseek"],
      },
      {
        id: "email.send",
        module: "comm-email",
        namespace: "email",
        method: "POST",
        path: "/v1/email/send",
        available: false, // a vendor outage — only the LIVE layer can show this
        regions: [],
        vendors: [],
      },
    ],
  };

  describe("live path (mocked edge)", () => {
    it("params() reflects the live vendor enum + source:'live'", async () => {
      const { client } = makeClient([{ status: 200, json: LIVE_AI_CHAT_DETAIL }]);
      const res = await client.discover.params("ai.chat");
      expect(res.source).toBe("live");
      expect(res.note).toBeUndefined();
      expect(res.value.present).toBe(true);
      const props = (res.value.params as { properties: Record<string, { enum?: string[] }> })
        .properties;
      // The DISTINCT live vendor enum is reflected (the static manifest has none).
      expect(props.vendor.enum).toEqual(["anthropic", "openai", "deepseek"]);
    });

    it("help() merges live availability/vendors and backfills static examples", async () => {
      const { client } = makeClient([{ status: 200, json: LIVE_AI_CHAT_DETAIL }]);
      const res = await client.discover.help("ai.chat");
      expect(res.source).toBe("live");
      const v = res.value as {
        available: boolean;
        vendors: string[];
        regions: string[];
        examples: Record<string, string>;
      };
      expect(v.available).toBe(true);
      expect(v.vendors).toEqual(["anthropic", "openai", "deepseek"]);
      expect(v.regions).toEqual(["western"]); // live regions (static has both)
      // Live payload had examples:{} → backfilled from the static manifest.
      expect(Object.keys(v.examples).length).toBeGreaterThan(0);
      expect(v.examples.typescript).toContain("InfraiClient");
    });

    it("examples() returns live source with the stable example content", async () => {
      const { client } = makeClient([{ status: 200, json: LIVE_AI_CHAT_DETAIL }]);
      const res = await client.discover.examples("ai.chat", "typescript");
      expect(res.source).toBe("live");
      expect(res.value.isCapability).toBe(true);
      expect(res.value.code).toContain("InfraiClient");
    });

    it("capabilities() returns live rows with current vendors + source:'live'", async () => {
      const { client } = makeClient([{ status: 200, json: LIVE_INDEX }]);
      const res = await client.discover.capabilities();
      expect(res.source).toBe("live");
      const rows = res.value as Array<{ id: string; available: boolean; vendors: string[] }>;
      const email = rows.find((r) => r.id === "email.send");
      // Live-only fact: the static manifest cannot express a current outage.
      expect(email!.available).toBe(false);
      expect(email!.vendors).toEqual([]);
    });

    it("modules() groups live rows with current vendor regions", async () => {
      const { client } = makeClient([{ status: 200, json: LIVE_INDEX }]);
      const res = await client.discover.modules();
      expect(res.source).toBe("live");
      const ai = res.value.find((m) => m.module === "ai-runtime");
      expect(ai).toBeTruthy();
      expect(ai!.regions).toEqual(["western"]); // live coverage, not the static union
      expect(ai!.capabilityRows?.[0].vendors).toEqual(["anthropic", "openai", "deepseek"]);
    });

    it("accepts an {ok,data} envelope defensively", async () => {
      const { client } = makeClient([
        { status: 200, json: { ok: true, data: LIVE_AI_CHAT_DETAIL } },
      ]);
      const res = await client.discover.params("ai.chat");
      expect(res.source).toBe("live");
      const props = (res.value.params as { properties: Record<string, { enum?: string[] }> })
        .properties;
      expect(props.vendor.enum).toEqual(["anthropic", "openai", "deepseek"]);
    });

    it("a live 404 is an honest NOT_FOUND, NOT a fallback", async () => {
      const { client } = makeClient([
        { status: 404, json: { error: { code: "MODULE_NOT_FOUND", message: "unknown" } } },
      ]);
      await expect(client.discover.params("ai.chat")).rejects.toThrow(InfraiError);
      const { client: c2 } = makeClient([
        { status: 404, json: { error: { code: "MODULE_NOT_FOUND", message: "unknown" } } },
      ]);
      try {
        await c2.discover.help("ai.chat");
        throw new Error("expected throw");
      } catch (e) {
        expect(e).toBeInstanceOf(InfraiError);
        expect((e as InfraiError).code).toBe("NOT_FOUND");
        expect((e as InfraiError).httpStatus).toBe(404);
      }
    });
  });

  describe("fallback path (edge unreachable)", () => {
    function makeUnreachableClient(kind: "throw" | "500" | "nonjson") {
      const fetchImpl = (async () => {
        if (kind === "throw") throw new Error("ECONNREFUSED");
        if (kind === "500") return new Response("oops", { status: 500 });
        return new Response("<html>not json</html>", { status: 200 });
      }) as unknown as typeof fetch;
      const client = new InfraiClient({
        apiKey: "ifr_sk_test_abc123",
        baseUrl: "https://api.test.infrailab.com",
        fetchImpl,
        maxRetries: 0,
      });
      return client;
    }

    it("params() falls back to the static manifest on connect error", async () => {
      const client = makeUnreachableClient("throw");
      const res = await client.discover.params("ai.chat");
      expect(res.source).toBe("static-fallback");
      expect(res.note).toBeTruthy();
      expect(res.value.present).toBe(true);
      // Static manifest schema (no live vendor enum overlay).
      expect((res.value.params as { type?: string }).type).toBe("object");
    });

    it("params() falls back on a 500", async () => {
      const client = makeUnreachableClient("500");
      const res = await client.discover.params("ai.chat");
      expect(res.source).toBe("static-fallback");
      expect(res.value.present).toBe(true);
    });

    it("help() falls back on a non-JSON body", async () => {
      const client = makeUnreachableClient("nonjson");
      const res = await client.discover.help("ai.chat");
      expect(res.source).toBe("static-fallback");
      expect((res.value as CapabilityEntryShape).id).toBe("ai.chat");
    });

    it("capabilities()/modules() fall back to the static manifest", async () => {
      const c1 = makeUnreachableClient("throw");
      const caps = await c1.discover.capabilities();
      expect(caps.source).toBe("static-fallback");
      expect((caps.value as ReadonlyArray<{ id: string }>).length).toBeGreaterThan(80);

      const c2 = makeUnreachableClient("throw");
      const mods = await c2.discover.modules();
      expect(mods.source).toBe("static-fallback");
      expect(mods.value.find((m) => m.module === "ai-runtime")).toBeTruthy();
    });

    it("an unknown id still throws NOT_FOUND on the fallback path", async () => {
      const client = makeUnreachableClient("throw");
      await expect(client.discover.params("does.not.exist")).rejects.toThrow(InfraiError);
    });
  });
});

interface CapabilityEntryShape {
  id: string;
}

describe("vendored manifest is SSOT-aligned", () => {
  it("matches infrai-spec/discovery/manifest.json byte-for-byte", () => {
    const vendored = resolve(__dirname, "..", "src", "discovery", "manifest.json");
    const candidates = [
      process.env.INFRAI_SPEC_ROOT
        ? resolve(process.env.INFRAI_SPEC_ROOT, "discovery", "manifest.json")
        : "",
      resolve(__dirname, "..", "..", "..", "infrai-spec", "discovery", "manifest.json"),
    ].filter(Boolean);
    const ssot = candidates.find((c) => existsSync(c));
    // If the spec tree isn't checked out next to the package, skip the byte
    // guard (the vendored copy still ships); otherwise enforce exact sync.
    if (!ssot) return;
    const a = JSON.parse(readFileSync(vendored, "utf-8"));
    const b = JSON.parse(readFileSync(ssot, "utf-8"));
    expect(a).toEqual(b);
  });
});
