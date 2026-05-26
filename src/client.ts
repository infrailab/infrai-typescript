/**
 * InfraiClient — top-level entry point.
 *
 *   const client = new InfraiClient({ apiKey: process.env.INFRAI_API_KEY });
 *   const r = await client.ai.chat({ messages: "hello" });
 *
 * Each namespace (client.ai, client.email, ...) is constructed once and
 * shares the same `HttpTransport`. Use `client.withTransport(t)` to inject
 * a custom transport (e.g. a mock for tests).
 */
import { HttpTransport, type HttpTransportOptions } from "./transport/http.js";
import { AiClient } from "./modules/ai-runtime.js";
import { EmailClient } from "./modules/comm-email.js";
import { JobClient } from "./modules/scheduling.js";
import { ObservabilityClient } from "./modules/observability.js";
import { PublicUrlClient } from "./modules/public-url.js";
import { AccountClient } from "./modules/account-billing.js";
import { SmsClient } from "./modules/sms.js";
import { CaptchaClient } from "./modules/captcha.js";
import { PdfClient } from "./modules/pdf.js";
import { ImageProcessClient } from "./modules/image-process.js";
import { RealtimeClient } from "./modules/realtime.js";
import { StorageClient } from "./modules/storage.js";
import { VideoClient } from "./modules/ai-video.js";
import { BillingClient } from "./modules/billing.js";
// Deploy/Db/Auth clients archived 2026-05-24 (R9 — Phase 3 candidates).
import { AnalyticsClient } from "./modules/analytics.js";
import { ByokClient } from "./byok.js";
import { LiveDiscover } from "./discovery/client.js";

export interface InfraiClientOptions {
  /** Project API key — required. Format: `ifr_sk_...` (secret) or `ifr_pk_...` (publishable, BFF only). */
  apiKey: string;
  /** Override base URL (default: https://api.infrailab.com). */
  baseUrl?: string;
  /** Per-request timeout in milliseconds (default: 30000). */
  timeoutMs?: number;
  /** Custom User-Agent suffix. */
  userAgent?: string;
  /** Inject a custom fetch (mocking, polyfill). */
  fetchImpl?: typeof fetch;
  /** Extra headers attached to every request. */
  defaultHeaders?: Record<string, string>;
  /** Max retry attempts for retryable errors (default: 3). */
  maxRetries?: number;
}

export const SDK_VERSION = "1.0.0-rc.1";

export class InfraiClient {
  public readonly transport: HttpTransport;

  // Phase 2 launch-aligned namespaces + BYOK
  public readonly ai: AiClient;
  public readonly email: EmailClient;
  public readonly job: JobClient;
  public readonly observability: ObservabilityClient;
  public readonly publicUrl: PublicUrlClient;
  public readonly account: AccountClient;
  public readonly sms: SmsClient;
  public readonly captcha: CaptchaClient;
  public readonly pdf: PdfClient;
  public readonly image: ImageProcessClient;
  public readonly realtime: RealtimeClient;
  public readonly storage: StorageClient;
  public readonly video: VideoClient;
  public readonly billing: BillingClient;
  // deploy / db / auth accessors archived 2026-05-24 (R9 — Phase 3 candidates).
  public readonly analytics: AnalyticsClient;
  public readonly byok: ByokClient;
  /**
   * §13.5 self-discovery (help / params / examples / modules), LIVE-FIRST.
   * Bound to this client's transport: each async method queries the edge's
   * public `/v1/discovery*` meta-endpoints for CURRENT vendors / availability /
   * regions (with the params `vendor` enum overlaid), falling back to the
   * bundled static manifest — labelled `source:"static-fallback"` — when the
   * edge is unreachable. The pure sync/offline static shape is the top-level
   * `discover` export (and `client.discover.static`).
   */
  public readonly discover: LiveDiscover;

  constructor(opts: InfraiClientOptions) {
    const httpOpts: HttpTransportOptions = {
      apiKey: opts.apiKey,
      baseUrl: opts.baseUrl ?? "https://api.infrailab.com",
      clientVersion: SDK_VERSION,
      ...(opts.timeoutMs !== undefined ? { timeoutMs: opts.timeoutMs } : {}),
      ...(opts.userAgent ? { userAgent: opts.userAgent } : {}),
      ...(opts.fetchImpl ? { fetchImpl: opts.fetchImpl } : {}),
      ...(opts.defaultHeaders ? { defaultHeaders: opts.defaultHeaders } : {}),
      ...(opts.maxRetries !== undefined ? { maxRetries: opts.maxRetries } : {}),
    };
    this.transport = new HttpTransport(httpOpts);
    this.ai = new AiClient(this.transport);
    this.email = new EmailClient(this.transport);
    this.job = new JobClient(this.transport);
    this.observability = new ObservabilityClient(this.transport);
    this.publicUrl = new PublicUrlClient(this.transport);
    this.account = new AccountClient(this.transport);
    this.sms = new SmsClient(this.transport);
    this.captcha = new CaptchaClient(this.transport);
    this.pdf = new PdfClient(this.transport);
    this.image = new ImageProcessClient(this.transport);
    this.realtime = new RealtimeClient(this.transport);
    this.storage = new StorageClient(this.transport);
    this.video = new VideoClient(this.transport);
    this.billing = new BillingClient(this.transport);
    this.analytics = new AnalyticsClient(this.transport);
    this.byok = new ByokClient(this.transport);
    this.discover = new LiveDiscover(this.transport);
  }
}
