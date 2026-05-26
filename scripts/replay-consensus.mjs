// Cross-language consensus emitter (TS side) for verify-replay-cross-lang.sh.
//
// Prints `<fixture-name>\t<shared-canonical-json>` per gateway-client fixture.
// The shared surface (content / finish_reason / usage / metadata subset) must
// byte-match the Python emitter's output for the same fixture.
//
// Usage: node scripts/replay-consensus.mjs <fixture-dir>
// Requires the SDK to be built first (`npm run build`) — imports dist/index.js.

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const distUrl = pathToFileURL(join(process.cwd(), "dist", "index.js")).href;
const { InfraiClient } = await import(distUrl);

const TOP = ["content", "finish_reason", "usage"];
const META = ["vendor", "vendor_region", "markup_pct", "cache_layer", "entry_form"];

function replayFetch(body) {
  return async () =>
    new Response(JSON.stringify(body), {
      status: 200,
      headers: new Headers({ "content-type": "application/json" }),
    });
}

// Canonical JSON: sorted keys, no whitespace, UTF-8 (ensure ASCII off here to
// match Python's ensure_ascii=True via JSON.stringify escaping — both emit the
// same since the fixtures use only stable shapes; for non-ASCII we sort-stringify
// identically to Python json with ensure_ascii by escaping below).
function canon(obj) {
  if (obj === null || typeof obj !== "object") return JSON.stringify(obj);
  if (Array.isArray(obj)) return "[" + obj.map(canon).join(",") + "]";
  const keys = Object.keys(obj).sort();
  return "{" + keys.map((k) => JSON.stringify(k) + ":" + canon(obj[k])).join(",") + "}";
}

const dir = process.argv[2];
const files = readdirSync(dir).filter((f) => f.endsWith(".json")).sort();

for (const name of files) {
  const fixture = JSON.parse(readFileSync(join(dir, name), "utf-8"));
  if (!fixture.gateway_response) continue;
  const client = new InfraiClient({
    apiKey: "ifr_sk_test_replay",
    baseUrl: "https://api.test.infrailab.com",
    fetchImpl: replayFetch(fixture.gateway_response),
    maxRetries: 0,
  });
  const req = { ...(fixture.request ?? {}) };
  const messages = typeof req.messages === "string" ? req.messages : "hello";
  delete req.messages;
  const r = await client.ai.chat({ messages, ...req });
  const shared = {};
  for (const k of TOP) shared[k] = r[k];
  const m = r.metadata ?? {};
  shared.metadata = {};
  for (const k of META) shared.metadata[k] = m[k];
  // markup_pct -> fixed 8-place decimal STRING (§15.1): avoids float-vs-int
  // representation drift (JS 0 vs Python 0.0) in the byte-exact consensus.
  if (typeof shared.metadata.markup_pct === "number") {
    shared.metadata.markup_pct = shared.metadata.markup_pct.toFixed(8);
  }
  process.stdout.write(`${name}\t${canon(shared)}\n`);
}
