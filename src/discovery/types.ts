/**
 * Discovery manifest types — §13.5 self-discovery surface.
 *
 * SSOT: infrai-spec/discovery/manifest.json (SSOT-generated). The package
 * vendors a COPY at src/discovery/manifest.json so the data ships in dist/
 * with no runtime dependency on infrai-spec. These types describe that shape
 * exactly; nothing here is hand-authored data.
 */

/** Deployment region a capability is offered in. */
export type DiscoveryRegion = "western" | "china";

/** GA / availability tier of a capability (e.g. "ga"). Open string set. */
export type DiscoveryAvailability = string;

/** Source languages an example may be authored in (`json` = raw payload). */
export type DiscoveryExampleLang =
  | "python"
  | "typescript"
  | "go"
  | "rust"
  | "java"
  | "json";

/** Per-language example snippets. Sparse — a capability may carry none. */
export type DiscoveryExamples = Partial<Record<DiscoveryExampleLang, string>>;

/**
 * A JSON Schema fragment describing a capability's request params.
 *
 * Honest reality: only a minority of capabilities ship a non-empty schema.
 * An empty object (`{}`) means "no machine-readable params published yet".
 */
export type DiscoveryParams = Record<string, unknown>;

/** One capability entry in the discovery manifest. */
export interface CapabilityEntry {
  /** Dot id, e.g. `ai.chat`, `email.send`. */
  id: string;
  /** Owning module, e.g. `ai-runtime`. */
  module: string;
  /** Namespace segment, e.g. `ai`. */
  namespace: string;
  /** Action segment, e.g. `chat`. */
  action: string;
  /** HTTP method on the edge. */
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  /** Canonical edge path, e.g. `/v1/ai/chat`. */
  path: string;
  /** Whether the operation is idempotent. */
  idempotent: boolean;
  /** Availability tier (e.g. `ga`). */
  availability: DiscoveryAvailability;
  /** Regions this capability is offered in. */
  regions: DiscoveryRegion[];
  /** Human summary (may be empty). */
  summary: string;
  /** Pointer into the SSOT schema set, or null if none. */
  request_schema_ref: string | null;
  /** JSON Schema for request params; `{}` when none published. */
  params: DiscoveryParams;
  /** Error codes this capability may surface (SSOT registry codes). */
  errors: string[];
  /** Per-language examples; sparse. */
  examples: DiscoveryExamples;
}

/** Coverage statistics emitted by the manifest generator. */
export interface DiscoveryCoverage {
  capabilities_total: number;
  with_params: number;
  with_any_example: number;
  examples: Record<string, number>;
}

/** The full discovery manifest. */
export interface DiscoveryManifest {
  version: string;
  regions: DiscoveryRegion[];
  capabilities: CapabilityEntry[];
  coverage: DiscoveryCoverage;
}

/** A module grouping, as returned by `discover.modules()`. */
export interface ModuleSummary {
  /** Module id, e.g. `ai-runtime`. */
  module: string;
  /** Capability ids belonging to the module (sorted). */
  capabilities: string[];
  /** Union of availability tiers across the module's capabilities. */
  availability: DiscoveryAvailability[];
  /** Union of regions across the module's capabilities. */
  regions: DiscoveryRegion[];
}

/**
 * Result of `discover.params(id)`. `present` is false (and `params` is `{}`)
 * when no machine-readable schema has been published for the capability — the
 * `note` explains the honest gap rather than fabricating a schema.
 */
export interface ParamsResult {
  id: string;
  present: boolean;
  params: DiscoveryParams;
  request_schema_ref: string | null;
  note?: string;
}

/**
 * Which surface answered a LIVE-FIRST discovery query:
 * - `"live"`          — the edge `/v1/discovery*` meta-endpoint served it
 *   (CURRENT vendors / availability / regions, vendor enum overlaid).
 * - `"static-fallback"` — the edge was unreachable (timeout / connect error /
 *   non-2xx / non-JSON), so the bundled static manifest (the stable shape,
 *   build-time-frozen availability, NO vendor info) answered. Always labelled.
 */
export type DiscoverySource = "live" | "static-fallback";

/** Human note attached to every `static-fallback` result. */
export const FALLBACK_NOTE =
  "offline — served from the bundled static manifest (stable shape: params " +
  "structure, examples, errors, method/path). 'available' / 'vendors' / " +
  "'regions' are build-time defaults, NOT current; reconnect to the edge for " +
  "live vendor + availability data.";

/**
 * One capability row from the live index (`GET /v1/discovery`). Carries the
 * CURRENT availability / regions / active vendors — none of which the static
 * manifest can express. `availability`/`action`/`summary`/`idempotent` are
 * merged in from the static manifest (the live index omits them).
 */
export interface LiveIndexEntry {
  id: string;
  module: string;
  namespace: string;
  method: string;
  path: string;
  /** LIVE: is the capability dispatchable right now. */
  available: boolean;
  /** LIVE: regions the current vendors cover. */
  regions: string[];
  /** LIVE: vendor names usable right now (`[]` when none up). */
  vendors: string[];
  /** Merged from the static manifest (live index omits these). */
  availability?: DiscoveryAvailability;
  action?: string;
  summary?: string;
  idempotent?: boolean;
}

/**
 * The live per-capability detail (`GET /v1/discovery/{capability}`), merged
 * with the static manifest for the fields the live payload omits. The live
 * `params` schema already has its `vendor` property `enum` overlaid with the
 * vendors usable right now.
 */
export interface LiveCapabilityDetail {
  id: string;
  module: string;
  namespace: string;
  action: string;
  method: string;
  path: string;
  idempotent: boolean;
  /** LIVE dynamic state. */
  available: boolean;
  vendors: string[];
  regions: string[];
  /** Stable params schema with the live `vendor` enum overlaid; `{}` when none. */
  params: DiscoveryParams;
  errors: string[];
  examples: DiscoveryExamples;
  /** Whether the edge tracks a per-vendor model list (false today). */
  models_tracked?: boolean;
  /** Merged from the static manifest (live detail omits these). */
  availability?: DiscoveryAvailability;
  summary?: string;
  request_schema_ref?: string | null;
  /** Honest note when the live payload has no published param shape. */
  params_note?: string;
}

/** A live-first result envelope: the value plus which surface answered. */
export interface LiveResult<T> {
  source: DiscoverySource;
  /** Present (with FALLBACK_NOTE) only when `source === "static-fallback"`. */
  note?: string;
  value: T;
}

/**
 * A module summary as returned by the LIVE-FIRST `client.discover.modules()`.
 * `regions` is widened to `string[]` (vs `ModuleSummary`'s closed
 * `DiscoveryRegion[]`) because the LIVE layer reports whatever regions the
 * current vendors cover — an open set the static manifest cannot constrain.
 */
export interface LiveModuleSummary {
  /** Module id, e.g. `ai-runtime`. */
  module: string;
  /** Capability ids belonging to the module (sorted). */
  capabilities: string[];
  /** Union of availability tiers across the module's capabilities. */
  availability: string[];
  /** Union of LIVE regions across the module's capabilities. */
  regions: string[];
  /** Per-capability live rows (only present on a live result). */
  capabilityRows?: LiveIndexEntry[];
}

/**
 * Result of `discover.examples(idOrModule, lang?)`.
 *
 * When `lang` is given and present, `code` holds the snippet. When the
 * requested `lang` is missing, `code` is null and `availableLangs` lists what
 * the capability DOES ship (honest fallback). When called for a module (or
 * without `lang`), `byCapability` carries the per-capability example maps.
 */
export interface ExamplesResult {
  /** The id or module that was queried. */
  query: string;
  /** True if `query` matched a single capability. */
  isCapability: boolean;
  /** Requested language, if any. */
  lang?: DiscoveryExampleLang;
  /** The example code when a single (id, lang) was requested and found. */
  code: string | null;
  /** Languages available for the queried capability (incl. `json`). */
  availableLangs: DiscoveryExampleLang[];
  /** For module/no-lang queries: examples keyed by capability id. */
  byCapability?: Record<string, DiscoveryExamples>;
  /** Honest note when the requested language is unavailable. */
  note?: string;
}
