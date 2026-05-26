// Re-sync the vendored discovery manifest from the SSOT.
//
// Copies infrai-spec/discovery/manifest.json -> src/discovery/manifest.json so
// the §13.5 self-discovery surface ships current data in dist/ (no runtime
// dependency on infrai-spec). Run after the SSOT manifest is regenerated:
//
//   node scripts/sync-discovery-manifest.mjs
//   # or point at a custom spec root:
//   INFRAI_SPEC_ROOT=/path/to/infrai-spec node scripts/sync-discovery-manifest.mjs
//
// The guard test tests/discovery.test.ts ("vendored manifest is SSOT-aligned")
// fails until this is re-run, eliminating silent drift.

import { copyFileSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const pkgRoot = resolve(here, "..");

const candidates = [
  process.env.INFRAI_SPEC_ROOT
    ? resolve(process.env.INFRAI_SPEC_ROOT, "discovery", "manifest.json")
    : "",
  resolve(pkgRoot, "..", "..", "infrai-spec", "discovery", "manifest.json"),
].filter(Boolean);

const src = candidates.find((c) => existsSync(c));
if (!src) {
  console.error(`SSOT manifest not found. Tried:\n  ${candidates.join("\n  ")}`);
  process.exit(1);
}

const dest = resolve(pkgRoot, "src", "discovery", "manifest.json");
copyFileSync(src, dest);
console.log(`Synced discovery manifest:\n  from ${src}\n  to   ${dest}`);
