/**
 * routes.test.ts — guard that src/routes.ts stays aligned with the SSOT
 * infrai-spec/gateway/routes.json. If GW-FIX regenerates routes.json, this test
 * fails until src/routes.ts is regenerated — eliminating hand-written path drift
 * (the GW-OTHERS mandate: every client imports routes.json).
 */
import { describe, it, expect } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { ROUTES, resolveRoute, WIRE_CONTRACT } from "../src/routes.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

function loadSsotRoutes(): {
  routes: Record<string, { method: string; path: string; idempotent: boolean; module: string; path_params?: string[] }>;
  wire_contract: Record<string, unknown>;
} {
  const candidates = [
    process.env.INFRAI_SPEC_ROOT
      ? resolve(process.env.INFRAI_SPEC_ROOT, "gateway", "routes.json")
      : "",
    resolve(__dirname, "..", "..", "..", "infrai-spec", "gateway", "routes.json"),
  ].filter(Boolean);
  const f = candidates.find((c) => existsSync(c));
  if (!f) throw new Error(`cannot locate routes.json; tried ${candidates.join(", ")}`);
  return JSON.parse(readFileSync(f, "utf-8"));
}

describe("routes table is SSOT-aligned", () => {
  const ssot = loadSsotRoutes();

  it("has the same set of capabilities as routes.json", () => {
    expect(Object.keys(ROUTES).sort()).toEqual(Object.keys(ssot.routes).sort());
  });

  it("every capability has the canonical method + path from routes.json", () => {
    for (const [cap, def] of Object.entries(ssot.routes)) {
      const ours = (ROUTES as Record<string, { method: string; path: string; idempotent: boolean }>)[cap];
      expect(ours, `missing capability ${cap}`).toBeTruthy();
      expect(ours.method, `${cap} method`).toBe(def.method);
      expect(ours.path, `${cap} path`).toBe(def.path);
      expect(ours.idempotent, `${cap} idempotent`).toBe(def.idempotent);
    }
  });

  it("mirrors the wire_contract block", () => {
    expect(WIRE_CONTRACT).toEqual(ssot.wire_contract);
  });

  it("resolveRoute substitutes path params", () => {
    const r = resolveRoute("email.get", { id: "em_123" });
    expect(r.path).toBe("/v1/email/em_123");
    expect(r.method).toBe("GET");
    // canonical AI live token (was hand-written /v1/ai/live/token — now SSOT)
    expect(resolveRoute("ai.realtime.token").path).toBe("/v1/ai/realtime/token");
  });
});
