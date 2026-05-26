/**
 * discover — in-language §13.5 self-discovery surface.
 *
 * Mirrors the protocol's `help / params / examples / modules list` verbs as a
 * library API:
 *
 * ```ts
 * import { discover } from "@infrai/sdk";
 *
 * discover.capabilities();                 // every capability entry
 * discover.modules();                      // grouped by module + region/availability
 * discover.help("ai.chat");                // one capability entry
 * discover.params("ai.chat");              // JSON Schema (or {} + honest note)
 * discover.examples("ai.chat", "typescript"); // example code (or available langs)
 * ```
 *
 * SSOT discipline: every value comes from the vendored manifest
 * (src/discovery/manifest.json, a copy of infrai-spec/discovery/manifest.json).
 * Nothing is hand-authored. When a capability has no published params, we
 * return `{}` plus a `note`; when a requested example language is missing, we
 * list the languages that ARE available (including `json`).
 */
import { InfraiError } from "../errors/index.js";
// Vendored copy of infrai-spec/discovery/manifest.json (resolveJsonModule).
// Inlined into dist/ by tsup so there is no runtime file dependency.
import manifestJson from "./manifest.json";
import type {
  CapabilityEntry,
  DiscoveryExampleLang,
  DiscoveryManifest,
  ExamplesResult,
  ModuleSummary,
  ParamsResult,
} from "./types.js";

export type {
  CapabilityEntry,
  DiscoveryAvailability,
  DiscoveryCoverage,
  DiscoveryExampleLang,
  DiscoveryExamples,
  DiscoveryManifest,
  DiscoveryParams,
  DiscoveryRegion,
  DiscoverySource,
  ExamplesResult,
  LiveCapabilityDetail,
  LiveIndexEntry,
  LiveModuleSummary,
  LiveResult,
  ModuleSummary,
  ParamsResult,
} from "./types.js";
export { FALLBACK_NOTE } from "./types.js";

/** The bundled discovery manifest (a frozen copy of the SSOT manifest). */
export const MANIFEST: DiscoveryManifest = manifestJson as DiscoveryManifest;

/** Manifest schema version (e.g. `v1`). */
export const MANIFEST_VERSION: string = MANIFEST.version;

const BY_ID: ReadonlyMap<string, CapabilityEntry> = new Map(
  MANIFEST.capabilities.map((c) => [c.id, c]),
);

function requireCapability(id: string): CapabilityEntry {
  const cap = BY_ID.get(id);
  if (!cap) {
    throw new InfraiError({
      code: "NOT_FOUND",
      message: `unknown capability '${id}'. Try discover.capabilities() to list valid ids (e.g. 'ai.chat', 'email.send').`,
      module: "discovery",
      httpStatus: 404,
    });
  }
  return cap;
}

function uniqueSorted<T>(values: Iterable<T>): T[] {
  return [...new Set(values)].sort() as T[];
}

/** Every capability entry in the manifest (in manifest order). */
export function capabilities(): readonly CapabilityEntry[] {
  return MANIFEST.capabilities;
}

/** True if `id` is a known capability. */
export function has(id: string): boolean {
  return BY_ID.has(id);
}

/**
 * `help <capability>` — the full entry for one capability id.
 * Throws an InfraiError(NOT_FOUND) for an unknown id.
 */
export function help(id: string): CapabilityEntry {
  return requireCapability(id);
}

/**
 * `params <capability>` — the request JSON Schema for a capability.
 *
 * Honest about gaps: when no schema is published (`params === {}`),
 * `present` is false and a `note` explains the gap — we never fabricate one.
 */
export function params(id: string): ParamsResult {
  const cap = requireCapability(id);
  const present = Object.keys(cap.params).length > 0;
  const base: ParamsResult = {
    id: cap.id,
    present,
    params: cap.params,
    request_schema_ref: cap.request_schema_ref,
  };
  if (present) return base;
  return {
    ...base,
    note: `No machine-readable params schema is published for '${cap.id}' yet. ${
      cap.request_schema_ref
        ? `Reference: ${cap.request_schema_ref}.`
        : "See the request_schema_ref / SDK module types for the request shape."
    }`,
  };
}

/**
 * `examples <capability> --lang` — example code for a capability.
 *
 * - `discover.examples("ai.chat", "typescript")` → that snippet (or, if the
 *   language is missing, `code: null` + the available languages).
 * - `discover.examples("ai.chat")` → all of the capability's example langs.
 * - `discover.examples("ai-runtime")` → examples for every capability in a
 *   module, keyed by capability id.
 */
export function examples(
  idOrModule: string,
  lang?: DiscoveryExampleLang,
): ExamplesResult {
  const cap = BY_ID.get(idOrModule);

  if (cap) {
    const availableLangs = uniqueSorted(
      Object.keys(cap.examples) as DiscoveryExampleLang[],
    );
    if (lang) {
      const code = cap.examples[lang] ?? null;
      const result: ExamplesResult = {
        query: idOrModule,
        isCapability: true,
        lang,
        code,
        availableLangs,
      };
      if (code === null) {
        result.note =
          availableLangs.length > 0
            ? `No '${lang}' example for '${cap.id}'. Available languages: ${availableLangs.join(", ")}.`
            : `No examples published for '${cap.id}' yet.`;
      }
      return result;
    }
    const result: ExamplesResult = {
      query: idOrModule,
      isCapability: true,
      code: null,
      availableLangs,
      byCapability: { [cap.id]: cap.examples },
    };
    if (availableLangs.length === 0) {
      result.note = `No examples published for '${cap.id}' yet.`;
    }
    return result;
  }

  // Treat as a module id.
  const inModule = MANIFEST.capabilities.filter((c) => c.module === idOrModule);
  if (inModule.length === 0) {
    throw new InfraiError({
      code: "NOT_FOUND",
      message: `'${idOrModule}' is neither a known capability nor a module. Try discover.modules() or discover.capabilities().`,
      module: "discovery",
      httpStatus: 404,
    });
  }
  const byCapability: Record<string, CapabilityEntry["examples"]> = {};
  const langs = new Set<DiscoveryExampleLang>();
  for (const c of inModule) {
    byCapability[c.id] = c.examples;
    for (const l of Object.keys(c.examples) as DiscoveryExampleLang[]) langs.add(l);
  }
  const result: ExamplesResult = {
    query: idOrModule,
    isCapability: false,
    code: null,
    availableLangs: uniqueSorted(langs),
    byCapability,
  };
  if (lang) {
    result.lang = lang;
    if (!langs.has(lang)) {
      result.note = `No '${lang}' examples in module '${idOrModule}'. Available languages: ${result.availableLangs.join(", ") || "(none)"}.`;
    }
  }
  return result;
}

/**
 * `modules list` — capabilities grouped by module, each with the union of
 * regions and availability tiers (per §13.5's region/availability columns).
 */
export function modules(): ModuleSummary[] {
  const byModule = new Map<string, CapabilityEntry[]>();
  for (const c of MANIFEST.capabilities) {
    const arr = byModule.get(c.module);
    if (arr) arr.push(c);
    else byModule.set(c.module, [c]);
  }
  return [...byModule.entries()]
    .map(([module, caps]) => ({
      module,
      capabilities: uniqueSorted(caps.map((c) => c.id)),
      availability: uniqueSorted(caps.map((c) => c.availability)),
      regions: uniqueSorted(caps.flatMap((c) => c.regions)),
    }))
    .sort((a, b) => a.module.localeCompare(b.module));
}

/** Coverage stats from the manifest (honest reporting of params/example gaps). */
export function coverage(): DiscoveryManifest["coverage"] {
  return MANIFEST.coverage;
}

/**
 * The `discover` namespace object — bundles the verbs above so callers can do
 * `import { discover } from "@infrai/sdk"; discover.help("ai.chat")`.
 */
export const discover = {
  version: MANIFEST_VERSION,
  manifest: MANIFEST,
  capabilities,
  has,
  help,
  params,
  examples,
  modules,
  coverage,
} as const;

export type Discover = typeof discover;
