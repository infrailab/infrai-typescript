/**
 * client.ts — `client.discover`, the LIVE-FIRST §13.5 self-discovery surface
 * bound to an `InfraiClient`'s transport.
 *
 * Two layers, mirroring the edge (`infrai_edge/routes/discovery.py`) and the
 * Python SDK (`infrai.discover`):
 *
 *  - **Live, dynamic (DEFAULT)** — `GET {baseUrl}/v1/discovery*` serves the
 *    CURRENT availability, the CURRENT active vendor list per capability
 *    (overlaid onto the params schema's `vendor` enum) and the regions those
 *    vendors cover. A vendor going down / coming back is reflected immediately.
 *
 *  - **Static shape (FALLBACK only)** — the vendored snapshot of the SSOT
 *    manifest (`src/discovery/manifest.json`). It is the STABLE SHAPE
 *    (capability ids, method/path, param FIELD STRUCTURE, examples, errors) but
 *    HARDCODES availability/regions and has NO vendor info. Used ONLY when the
 *    edge is unreachable (timeout / connect error / non-2xx / non-JSON), and
 *    ALWAYS labelled `source === "static-fallback"` with a `note` so stale
 *    vendor/availability is never presented as current.
 *
 * Every async method returns a `LiveResult<T>` carrying a `source` marker
 * (`"live"` vs `"static-fallback"`); the SYNC `discover.*` top-level export
 * stays the pure static (offline) shape. A live 404 on a detail lookup is an
 * HONEST not-found and throws the SDK's `InfraiError(NOT_FOUND)`, NOT a
 * fallback.
 *
 * Transport reuse: the live GETs go through `HttpTransport.getPublic` (same
 * `fetchImpl` / `baseUrl` / `apiKey` as every other call — no new HTTP dep,
 * short timeout). Tests mock it via the same injected fetch.
 */
import type { HttpTransport } from "../transport/http.js";
import { InfraiError } from "../errors/index.js";
import {
  capabilities as staticCapabilities,
  coverage as staticCoverage,
  examples as staticExamples,
  has as staticHas,
  help as staticHelp,
  MANIFEST,
  modules as staticModules,
  params as staticParams,
} from "./index.js";
import {
  fetchLiveDetail,
  fetchLiveIndex,
  LIVE_DISCOVERY_TIMEOUT_MS,
  type LiveDetailRaw,
  type LiveIndexRaw,
} from "./live.js";
import {
  FALLBACK_NOTE,
  type CapabilityEntry,
  type DiscoveryExampleLang,
  type ExamplesResult,
  type LiveCapabilityDetail,
  type LiveIndexEntry,
  type LiveModuleSummary,
  type LiveResult,
  type ParamsResult,
} from "./types.js";

const STATIC_INDEX: ReadonlyMap<string, CapabilityEntry> = new Map(
  MANIFEST.capabilities.map((c) => [c.id, c]),
);

function uniqueSorted<T>(values: Iterable<T>): T[] {
  return [...new Set(values)].sort() as T[];
}

function notFound(id: string): InfraiError {
  return new InfraiError({
    code: "NOT_FOUND",
    message: `unknown capability '${id}'. Try client.discover.capabilities() to list valid ids (e.g. 'ai.chat', 'email.send').`,
    module: "discovery",
    httpStatus: 404,
  });
}

/**
 * Merge a LIVE detail with its static manifest entry. Live wins for the DYNAMIC
 * facts (available / vendors / regions / params-with-vendor-enum / models). The
 * static manifest backfills the STABLE fields the live payload omits
 * (availability / summary / request_schema_ref) and `examples` / `errors` /
 * `params` shape ONLY when the live payload left them empty.
 */
function mergeLiveDetail(live: LiveDetailRaw, stat?: CapabilityEntry): LiveCapabilityDetail {
  const liveParams = live.params && Object.keys(live.params).length > 0 ? live.params : undefined;
  const liveExamples =
    live.examples && Object.keys(live.examples).length > 0
      ? (live.examples as CapabilityEntry["examples"])
      : undefined;
  const liveErrors = Array.isArray(live.errors) && live.errors.length > 0 ? live.errors : undefined;

  return {
    id: live.id,
    module: live.module ?? stat?.module ?? "",
    namespace: live.namespace ?? stat?.namespace ?? "",
    action: live.action ?? stat?.action ?? "",
    method: live.method ?? stat?.method ?? "",
    path: live.path ?? stat?.path ?? "",
    idempotent: live.idempotent ?? stat?.idempotent ?? false,
    // LIVE dynamic state always wins:
    available: live.available,
    vendors: Array.isArray(live.vendors) ? live.vendors : [],
    regions: Array.isArray(live.regions) ? live.regions : [],
    // Stable shape (live `vendor` enum already overlaid by the edge); backfill:
    params: liveParams ?? (stat?.params ?? {}),
    errors: liveErrors ?? (stat?.errors ?? []),
    examples: liveExamples ?? (stat?.examples ?? {}),
    models_tracked: live.models_tracked ?? false,
    availability: stat?.availability ?? "ga",
    summary: stat?.summary ?? "",
    request_schema_ref: stat?.request_schema_ref ?? null,
    ...(live.params_note ? { params_note: live.params_note } : {}),
  };
}

/** Merge a live index row with the static manifest's stable fields. */
function mergeLiveIndexRow(e: LiveIndexRaw): LiveIndexEntry {
  const c = STATIC_INDEX.get(e.id);
  return {
    id: e.id,
    module: e.module,
    namespace: e.namespace,
    method: e.method,
    path: e.path,
    available: e.available,
    regions: Array.isArray(e.regions) ? e.regions : [],
    vendors: Array.isArray(e.vendors) ? e.vendors : [],
    availability: c?.availability ?? "ga",
    action: c?.action ?? "",
    summary: c?.summary ?? "",
    idempotent: c?.idempotent ?? false,
  };
}

/** Build a `ParamsResult` from a (possibly live) capability detail. */
function paramsResultFrom(
  id: string,
  params: Record<string, unknown>,
  requestSchemaRef: string | null,
  paramsNote: string | undefined,
): ParamsResult {
  const present = Object.keys(params).length > 0;
  const base: ParamsResult = { id, present, params, request_schema_ref: requestSchemaRef };
  if (present) return base;
  return {
    ...base,
    note:
      paramsNote ??
      `No machine-readable params schema is published for '${id}' yet. ${
        requestSchemaRef
          ? `Reference: ${requestSchemaRef}.`
          : "See the request_schema_ref / SDK module types for the request shape."
      }`,
  };
}

/**
 * The LIVE-FIRST `client.discover` surface. Async methods hit the edge first,
 * fall back to the bundled static manifest on unreachable / non-2xx / non-JSON,
 * and tag every result with `source`. A live detail 404 is honest not-found.
 *
 * The sync `.static` accessor exposes the offline shape (the same object as the
 * top-level `discover` export) for callers that explicitly want the build-time
 * snapshot with no network call.
 */
export class LiveDiscover {
  private readonly transport: HttpTransport;
  private readonly timeoutMs: number;

  /** Manifest schema version (build-time static; the live index also returns one). */
  public readonly version: string = MANIFEST.version;

  constructor(transport: HttpTransport, opts: { timeoutMs?: number } = {}) {
    this.transport = transport;
    this.timeoutMs = opts.timeoutMs ?? LIVE_DISCOVERY_TIMEOUT_MS;
  }

  /** Sync OFFLINE (static-manifest) verbs — no network. Same shape as the top-level `discover`. */
  public readonly static = {
    version: MANIFEST.version,
    manifest: MANIFEST,
    capabilities: staticCapabilities,
    has: staticHas,
    help: staticHelp,
    params: staticParams,
    examples: staticExamples,
    modules: staticModules,
    coverage: staticCoverage,
  } as const;

  /** True if `id` is a known capability (static manifest — the id set is build-stable). */
  has(id: string): boolean {
    return staticHas(id);
  }

  /**
   * `capabilities` — every capability row, LIVE-FIRST. On a live hit each row
   * carries CURRENT `available` / `vendors` / `regions` (merged with the static
   * stable fields); on fallback the static manifest entries are returned.
   */
  async capabilities(): Promise<LiveResult<readonly LiveIndexEntry[] | readonly CapabilityEntry[]>> {
    const live = await fetchLiveIndex(this.transport, this.timeoutMs);
    if (live.ok === true) {
      return { source: "live", value: live.value.capabilities.map(mergeLiveIndexRow) };
    }
    return { source: "static-fallback", note: FALLBACK_NOTE, value: staticCapabilities() };
  }

  /**
   * `help <capability>` — the full entry for one capability, LIVE-FIRST. Throws
   * `InfraiError(NOT_FOUND)` when the live edge (or the static manifest, on
   * fallback) does not know the id.
   */
  async help(id: string): Promise<LiveResult<LiveCapabilityDetail | CapabilityEntry>> {
    const live = await fetchLiveDetail(this.transport, id, this.timeoutMs);
    if (live.ok === "not-found") throw notFound(id);
    if (live.ok === true) {
      return { source: "live", value: mergeLiveDetail(live.value, STATIC_INDEX.get(id)) };
    }
    // Edge unreachable → static. An unknown id here throws NOT_FOUND too.
    return { source: "static-fallback", note: FALLBACK_NOTE, value: staticHelp(id) };
  }

  /**
   * `params <capability>` — the request JSON Schema, LIVE-FIRST. On a live hit
   * the schema's `vendor` enum reflects the vendors usable RIGHT NOW (overlaid
   * by the edge). Empty `{}` + an honest `note` when no schema is published.
   */
  async params(id: string): Promise<LiveResult<ParamsResult>> {
    const live = await fetchLiveDetail(this.transport, id, this.timeoutMs);
    if (live.ok === "not-found") throw notFound(id);
    if (live.ok === true) {
      const stat = STATIC_INDEX.get(id);
      const merged = mergeLiveDetail(live.value, stat);
      return {
        source: "live",
        value: paramsResultFrom(
          id,
          merged.params,
          merged.request_schema_ref ?? null,
          merged.params_note,
        ),
      };
    }
    return { source: "static-fallback", note: FALLBACK_NOTE, value: staticParams(id) };
  }

  /**
   * `examples <capability> --lang` — example code, LIVE-FIRST. The example
   * CONTENT is the stable shape (identical across layers); the `source` marker
   * reflects which surface answered. For a CAPABILITY id we resolve live-first
   * (so an honest 404 throws); for a MODULE id we use the static manifest (the
   * capability→module membership is build-stable) and tag with the index's
   * reachability.
   */
  async examples(
    idOrModule: string,
    lang?: DiscoveryExampleLang,
  ): Promise<LiveResult<ExamplesResult>> {
    if (staticHas(idOrModule)) {
      const live = await fetchLiveDetail(this.transport, idOrModule, this.timeoutMs);
      if (live.ok === "not-found") throw notFound(idOrModule);
      if (live.ok === true) {
        const stat = STATIC_INDEX.get(idOrModule);
        const merged = mergeLiveDetail(live.value, stat);
        return {
          source: "live",
          value: examplesResultFromBag(idOrModule, merged.examples, lang),
        };
      }
      return {
        source: "static-fallback",
        note: FALLBACK_NOTE,
        value: staticExamples(idOrModule, lang),
      };
    }
    // Module / unknown id: static handles membership + the NOT_FOUND throw.
    // Probe the index purely to learn reachability for the source marker.
    const idx = await fetchLiveIndex(this.transport, this.timeoutMs);
    const value = staticExamples(idOrModule, lang); // throws NOT_FOUND if neither
    if (idx.ok === true) return { source: "live", value };
    return { source: "static-fallback", note: FALLBACK_NOTE, value };
  }

  /**
   * `modules list` — capabilities grouped by module, LIVE-FIRST. On a live hit
   * the per-module `regions` reflect the CURRENT vendor coverage and the rows
   * carry live `available` / `vendors`; on fallback the static manifest groups
   * are returned.
   */
  async modules(): Promise<LiveResult<LiveModuleSummary[]>> {
    const live = await fetchLiveIndex(this.transport, this.timeoutMs);
    if (live.ok === true) {
      const rows = live.value.capabilities.map(mergeLiveIndexRow);
      const byModule = new Map<string, LiveIndexEntry[]>();
      for (const r of rows) {
        const arr = byModule.get(r.module);
        if (arr) arr.push(r);
        else byModule.set(r.module, [r]);
      }
      const summaries: LiveModuleSummary[] = [...byModule.entries()]
        .map(([module, caps]) => ({
          module,
          capabilities: uniqueSorted(caps.map((c) => c.id)),
          availability: uniqueSorted(caps.map((c) => c.availability ?? "ga")),
          regions: uniqueSorted(caps.flatMap((c) => c.regions)),
          capabilityRows: caps.slice().sort((a, b) => a.id.localeCompare(b.id)),
        }))
        .sort((a, b) => a.module.localeCompare(b.module));
      return { source: "live", value: summaries };
    }
    return { source: "static-fallback", note: FALLBACK_NOTE, value: staticModules() };
  }

  /** Coverage stats from the bundled manifest (build-time-stable — no live form). */
  coverage(): typeof MANIFEST.coverage {
    return staticCoverage();
  }
}

/**
 * Build an `ExamplesResult` from a (live or static) raw example bag for a single
 * capability — same shape as the sync static `examples()` so callers can read
 * either uniformly.
 */
function examplesResultFromBag(
  id: string,
  bag: CapabilityEntry["examples"],
  lang?: DiscoveryExampleLang,
): ExamplesResult {
  const availableLangs = uniqueSorted(Object.keys(bag) as DiscoveryExampleLang[]);
  if (lang) {
    const code = bag[lang] ?? null;
    const result: ExamplesResult = {
      query: id,
      isCapability: true,
      lang,
      code,
      availableLangs,
    };
    if (code === null) {
      result.note =
        availableLangs.length > 0
          ? `No '${lang}' example for '${id}'. Available languages: ${availableLangs.join(", ")}.`
          : `No examples published for '${id}' yet.`;
    }
    return result;
  }
  const result: ExamplesResult = {
    query: id,
    isCapability: true,
    code: null,
    availableLangs,
    byCapability: { [id]: bag },
  };
  if (availableLangs.length === 0) {
    result.note = `No examples published for '${id}' yet.`;
  }
  return result;
}

export type { LiveCapabilityDetail, LiveIndexEntry, LiveModuleSummary, LiveResult } from "./types.js";
