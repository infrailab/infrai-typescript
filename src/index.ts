/**
 * @infrai/sdk — main entry.
 *
 * ```ts
 * import { InfraiClient } from "@infrai/sdk";
 * const client = new InfraiClient({ apiKey: process.env.INFRAI_API_KEY! });
 * const r = await client.ai.chat({ messages: "hello" });
 * ```
 */
export { InfraiClient, SDK_VERSION, type InfraiClientOptions } from "./client.js";

// Transport
export {
  HttpTransport,
  generateUuidV4,
  type HttpTransportOptions,
  type RequestOptions,
  type InfraiResponse,
} from "./transport/http.js";
export { computeBackoff, sleep, sleepWithJitter } from "./transport/retry.js";
export { parseRateLimit, type RateLimitHint } from "./transport/ratelimit.js";

// Canonical JSON
export {
  canonicalSerialize,
  canonicalString,
  canonicalHash,
} from "./canonical/serialize.js";

// Errors
export {
  InfraiError,
  ERROR_REGISTRY,
  ErrorCodes,
  RETRY_POLICY_DEFAULT,
  isRetryableCode,
  errorFromHttp,
  type ErrorCode,
  type ErrorSpec,
  type InfraiErrorInit,
} from "./errors/index.js";

// Enums (closed/open sets, state machines)
export * from "./enums/generated.js";

// Representative schemas
export type {
  ErrorInfo,
  ResultMetadata,
  CostBreakdown,
  TokenUsage,
  RetryPolicy,
} from "./schemas/generated.js";

// Canonical route table (SSOT: infrai-spec/gateway/routes.json).
export { ROUTES, WIRE_CONTRACT, resolveRoute, type RouteDef, type Capability } from "./routes.js";

// §13.5 self-discovery (SSOT: infrai-spec/discovery/manifest.json, vendored).
// `discover` = the SYNC, OFFLINE static shape (no network). `client.discover`
// (a LiveDiscover instance bound to the client transport) is the LIVE-FIRST
// surface: it queries the edge's public /v1/discovery* meta-endpoints for the
// current vendors/availability/regions and falls back to this static manifest.
export {
  discover,
  capabilities as discoverCapabilities,
  modules as discoverModules,
  help as discoverHelp,
  params as discoverParams,
  examples as discoverExamples,
  coverage as discoverCoverage,
  MANIFEST as DISCOVERY_MANIFEST,
  MANIFEST_VERSION as DISCOVERY_MANIFEST_VERSION,
  type Discover,
  type DiscoveryManifest,
  type CapabilityEntry,
  type ModuleSummary,
  type ParamsResult,
  type ExamplesResult,
  type DiscoveryCoverage,
  type DiscoveryRegion,
  type DiscoveryAvailability,
  type DiscoveryExampleLang,
  type DiscoveryExamples,
  type DiscoveryParams,
} from "./discovery/index.js";

// LIVE-FIRST discovery surface (bound to the client transport).
export { LiveDiscover } from "./discovery/client.js";
export {
  fetchLiveIndex,
  fetchLiveDetail,
  LIVE_DISCOVERY_TIMEOUT_MS,
  LIVE_NOT_FOUND,
} from "./discovery/live.js";
export {
  FALLBACK_NOTE,
  type DiscoverySource,
  type LiveResult,
  type LiveIndexEntry,
  type LiveCapabilityDetail,
  type LiveModuleSummary,
} from "./discovery/types.js";

// Module client classes (rarely used directly; namespaces preferred)
export { AiClient } from "./modules/ai-runtime.js";
export { EmailClient } from "./modules/comm-email.js";
export { JobClient } from "./modules/scheduling.js";
export { ObservabilityClient } from "./modules/observability.js";
export { PublicUrlClient } from "./modules/public-url.js";
export { AccountClient } from "./modules/account-billing.js";
export { SmsClient } from "./modules/sms.js";
export { CaptchaClient } from "./modules/captcha.js";
export { PdfClient } from "./modules/pdf.js";
export { ImageProcessClient } from "./modules/image-process.js";
export { RealtimeClient } from "./modules/realtime.js";
export { StorageClient } from "./modules/storage.js";
export { VideoClient } from "./modules/ai-video.js";
export { BillingClient } from "./modules/billing.js";
// DeployClient / DbClient / AuthClient archived 2026-05-24 (R9 — Phase 3 candidates).
export { AnalyticsClient } from "./modules/analytics.js";
export { ByokClient, type ByokProvider, type ByokKey, type ByokRegisterOptions } from "./byok.js";

// Module types re-export (convenience).
export type {
  ChatMessage,
  ChatOptions,
  ChatResult,
  ChatStreamChunk,
  EmbedOptions,
  EmbedResult,
  ImageOptions,
  VisionOptions,
  TtsOptions,
  AsrOptions,
  LiveSessionToken,
} from "./modules/ai-runtime.js";
export type { EmailSendOptions, EmailRecord } from "./modules/comm-email.js";
export type { CronOptions, CronRecord, RunRecord, VerifyResult } from "./modules/scheduling.js";
export type { TrackEvent, SpanRecord, MetricPoint } from "./modules/observability.js";
export type { PublicUrlCreateOptions, PublicUrlRecord } from "./modules/public-url.js";
export type { AccountSummary, TopupOptions, TopupRecord } from "./modules/account-billing.js";
export type { SmsSendOptions, SmsRecord } from "./modules/sms.js";
export type { CaptchaVerifyOptions, CaptchaVerifyResult } from "./modules/captcha.js";
export type { PdfGenerateOptions, PdfResult } from "./modules/pdf.js";
export type { ImageRef, ImageOpResult } from "./modules/image-process.js";
export type { RealtimeTokenOptions, RealtimeToken } from "./modules/realtime.js";
export type { Bucket, ObjectMeta, PresignedUrl } from "./modules/storage.js";
export type { VideoGenerateOptions, VideoJob } from "./modules/ai-video.js";
export type { ChargeOptions, Charge, Refund } from "./modules/billing.js";
// Deploy/Db/Auth module types archived 2026-05-24 (R9 — Phase 3 candidates).
export type { AnalyticsEvent } from "./modules/analytics.js";
