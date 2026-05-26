/**
 * routes.ts -- canonical capability -> {method, path} table.
 *
 * GENERATED from infrai-spec/gateway/routes.json (the cross-language SSOT
 * every Infrai client imports). DO NOT hand-edit paths in module files --
 * resolve them here. The guard test tests/routes.test.ts asserts this table
 * stays aligned with infrai-spec/gateway/routes.json.
 */

export interface RouteDef {
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  path: string;
  idempotent: boolean;
  module: string;
  pathParams?: string[];
}

/** Wire contract (auth/body/idempotency/retry/request_id) from contract.yaml. */
export const WIRE_CONTRACT = {
  "auth_header": "Authorization",
  "auth_format": "Bearer <infrai_project_key>",
  "body_encoding": "canonical_json",
  "canonical_json": {
    "sort_keys": true,
    "separators": [
      ",",
      ":"
    ],
    "trailing_newline": true,
    "ensure_ascii": false
  },
  "idempotency_header": "Idempotency-Key",
  "idempotency_key_not_in_body": true,
  "content_hash_formula": "sha256(canonical_json(body without idempotency_key))",
  "retry_after_header": "Retry-After",
  "retry_after_body_field": "error.retry_after_ms",
  "retry_after_precedence": "header_first",
  "request_id_source": "metadata.request_id",
  "auth_client_error": "UNAUTHORIZED",
  "auth_vendor_error": "VENDOR_AUTH_ERROR"
} as const;

export const ROUTES = {
  "account.activate": { method: "POST", path: "/v1/activate", idempotent: true, module: "account-billing" },
  "account.whoami": { method: "GET", path: "/v1/account", idempotent: false, module: "account-billing" },
  "account.balance": { method: "GET", path: "/v1/account/balance", idempotent: false, module: "account-billing" },
  "account.topup": { method: "POST", path: "/v1/account/topup", idempotent: true, module: "account-billing" },
  "account.keys.list": { method: "GET", path: "/v1/account/keys", idempotent: false, module: "account-billing" },
  "account.keys.create": { method: "POST", path: "/v1/account/keys", idempotent: true, module: "account-billing" },
  "account.keys.revoke": { method: "DELETE", path: "/v1/account/keys/{id}", idempotent: true, module: "account-billing", pathParams: ["id"] },
  "account.tier": { method: "GET", path: "/v1/account/tier", idempotent: false, module: "account-billing" },
  "account.tier.upgrade": { method: "POST", path: "/v1/account/tier/upgrade", idempotent: true, module: "account-billing" },
  "account.usage": { method: "GET", path: "/v1/account/usage", idempotent: false, module: "account-billing" },
  "ai.chat": { method: "POST", path: "/v1/ai/chat", idempotent: true, module: "ai-runtime" },
  "ai.embed": { method: "POST", path: "/v1/ai/embed", idempotent: true, module: "ai-runtime" },
  "ai.image": { method: "POST", path: "/v1/ai/image", idempotent: true, module: "ai-runtime" },
  "ai.vision": { method: "POST", path: "/v1/ai/vision", idempotent: true, module: "ai-runtime" },
  "ai.tts": { method: "POST", path: "/v1/ai/tts", idempotent: true, module: "ai-runtime" },
  "ai.asr": { method: "POST", path: "/v1/ai/asr", idempotent: true, module: "ai-runtime" },
  "ai.realtime.token": { method: "POST", path: "/v1/ai/realtime/token", idempotent: true, module: "ai-runtime" },
  "email.send": { method: "POST", path: "/v1/email/send", idempotent: true, module: "comm-email" },
  "email.get": { method: "GET", path: "/v1/email/{id}", idempotent: false, module: "comm-email", pathParams: ["id"] },
  "email.list": { method: "GET", path: "/v1/email", idempotent: false, module: "comm-email" },
  "email.update": { method: "PATCH", path: "/v1/email/{id}", idempotent: true, module: "comm-email", pathParams: ["id"] },
  "email.cancel": { method: "POST", path: "/v1/email/{id}/cancel", idempotent: true, module: "comm-email", pathParams: ["id"] },
  "email.suppress": { method: "POST", path: "/v1/email/suppress", idempotent: true, module: "comm-email" },
  "email.domain.verify": { method: "POST", path: "/v1/email/domains/verify", idempotent: true, module: "comm-email" },
  "sms.send": { method: "POST", path: "/v1/sms/send", idempotent: true, module: "sms" },
  "sms.otp": { method: "POST", path: "/v1/sms/otp", idempotent: true, module: "sms" },
  "sms.verify": { method: "POST", path: "/v1/sms/verify", idempotent: true, module: "sms" },
  "sms.status": { method: "GET", path: "/v1/sms/{id}", idempotent: false, module: "sms", pathParams: ["id"] },
  "sms.list": { method: "GET", path: "/v1/sms", idempotent: false, module: "sms" },
  "scheduling.cron.create": { method: "POST", path: "/v1/scheduling/cron", idempotent: true, module: "scheduling" },
  "scheduling.cron.get": { method: "GET", path: "/v1/scheduling/cron/{id}", idempotent: false, module: "scheduling", pathParams: ["id"] },
  "scheduling.cron.list": { method: "GET", path: "/v1/scheduling/cron", idempotent: false, module: "scheduling" },
  "scheduling.cron.delete": { method: "DELETE", path: "/v1/scheduling/cron/{id}", idempotent: true, module: "scheduling", pathParams: ["id"] },
  "scheduling.run.list": { method: "GET", path: "/v1/scheduling/runs", idempotent: false, module: "scheduling" },
  "scheduling.queue.publish": { method: "POST", path: "/v1/scheduling/queue/publish", idempotent: true, module: "scheduling" },
  "scheduling.queue.consume": { method: "POST", path: "/v1/scheduling/queue/consume", idempotent: false, module: "scheduling" },
  "scheduling.webhook.send": { method: "POST", path: "/v1/scheduling/webhook/send", idempotent: true, module: "scheduling" },
  "scheduling.webhook.subscribe": { method: "POST", path: "/v1/scheduling/webhook/subscribe", idempotent: true, module: "scheduling" },
  "scheduling.webhook.delivery": { method: "GET", path: "/v1/scheduling/webhook/deliveries/{id}", idempotent: false, module: "scheduling", pathParams: ["id"] },
  "observability.error.capture": { method: "POST", path: "/v1/observability/errors", idempotent: true, module: "observability" },
  "observability.error.groups": { method: "GET", path: "/v1/observability/errors/groups", idempotent: false, module: "observability" },
  "observability.event.track": { method: "POST", path: "/v1/observability/events", idempotent: true, module: "observability" },
  "observability.span.report": { method: "POST", path: "/v1/observability/spans", idempotent: true, module: "observability" },
  "observability.metric.report": { method: "POST", path: "/v1/observability/metrics", idempotent: true, module: "observability" },
  "observability.flag.is_enabled": { method: "GET", path: "/v1/observability/flags/{key}", idempotent: false, module: "observability", pathParams: ["key"] },
  "observability.flag.set": { method: "POST", path: "/v1/observability/flags", idempotent: true, module: "observability" },
  "public_url.create": { method: "POST", path: "/v1/public-url", idempotent: true, module: "public-url" },
  "public_url.get": { method: "GET", path: "/v1/public-url/{id}", idempotent: false, module: "public-url", pathParams: ["id"] },
  "public_url.claim": { method: "POST", path: "/v1/public-url/{id}/claim", idempotent: true, module: "public-url", pathParams: ["id"] },
  "public_url.delete": { method: "DELETE", path: "/v1/public-url/{id}", idempotent: true, module: "public-url", pathParams: ["id"] },
  "public_url.domain.create": { method: "POST", path: "/v1/public-url/domains", idempotent: true, module: "public-url" },
  "captcha.verify": { method: "POST", path: "/v1/captcha/verify", idempotent: true, module: "captcha" },
  "captcha.widget.create": { method: "POST", path: "/v1/captcha/widgets", idempotent: true, module: "captcha" },
  "pdf.generate": { method: "POST", path: "/v1/pdf/generate", idempotent: true, module: "pdf" },
  "pdf.merge": { method: "POST", path: "/v1/pdf/merge", idempotent: true, module: "pdf" },
  "pdf.split": { method: "POST", path: "/v1/pdf/split", idempotent: true, module: "pdf" },
  "pdf.ocr": { method: "POST", path: "/v1/pdf/ocr", idempotent: true, module: "pdf" },
  "pdf.watermark": { method: "POST", path: "/v1/pdf/watermark", idempotent: true, module: "pdf" },
  "image.process": { method: "POST", path: "/v1/image/process", idempotent: true, module: "image-process" },
  "image.metadata": { method: "POST", path: "/v1/image/metadata", idempotent: true, module: "image-process" },
  "realtime.token.issue": { method: "POST", path: "/v1/realtime/token", idempotent: true, module: "realtime" },
  "realtime.channel.create": { method: "POST", path: "/v1/realtime/channels", idempotent: true, module: "realtime" },
  "realtime.channel.delete": { method: "DELETE", path: "/v1/realtime/channels/{channel}", idempotent: true, module: "realtime", pathParams: ["channel"] },
  "realtime.publish": { method: "POST", path: "/v1/realtime/publish", idempotent: true, module: "realtime" },
  "realtime.presence.get": { method: "GET", path: "/v1/realtime/channels/{channel}/presence", idempotent: false, module: "realtime", pathParams: ["channel"] },
  "storage.bucket.create": { method: "POST", path: "/v1/storage/buckets", idempotent: true, module: "storage" },
  "storage.bucket.list": { method: "GET", path: "/v1/storage/buckets", idempotent: false, module: "storage" },
  "storage.object.presign": { method: "POST", path: "/v1/storage/buckets/{bucket}/objects/{key}/presign", idempotent: true, module: "storage", pathParams: ["bucket", "key"] },
  "storage.object.delete": { method: "DELETE", path: "/v1/storage/buckets/{bucket}/objects/{key}", idempotent: true, module: "storage", pathParams: ["bucket", "key"] },
  "analytics.track": { method: "POST", path: "/v1/analytics/track", idempotent: true, module: "analytics" },
  "analytics.identify": { method: "POST", path: "/v1/analytics/identify", idempotent: true, module: "analytics" },
  "analytics.funnel": { method: "POST", path: "/v1/analytics/funnel", idempotent: false, module: "analytics" },
  "analytics.cohort": { method: "POST", path: "/v1/analytics/cohort", idempotent: false, module: "analytics" },
  "video.generate": { method: "POST", path: "/v1/video/generate", idempotent: true, module: "ai-video" },
  "video.status": { method: "GET", path: "/v1/video/jobs/{id}", idempotent: false, module: "ai-video", pathParams: ["id"] },
  "video.cancel": { method: "POST", path: "/v1/video/jobs/{id}/cancel", idempotent: true, module: "ai-video", pathParams: ["id"] },
  "billing.charge.create": { method: "POST", path: "/v1/billing/charges", idempotent: true, module: "billing" },
  "billing.charge.get": { method: "GET", path: "/v1/billing/charges/{id}", idempotent: false, module: "billing", pathParams: ["id"] },
  "billing.refund.create": { method: "POST", path: "/v1/billing/refunds", idempotent: true, module: "billing" },
  "byok.register": { method: "POST", path: "/v1/byok", idempotent: true, module: "account-billing" },
  "byok.list": { method: "GET", path: "/v1/byok", idempotent: false, module: "account-billing" },
  "byok.test": { method: "POST", path: "/v1/byok/{id}/test", idempotent: true, module: "account-billing", pathParams: ["id"] },
  "byok.disable": { method: "POST", path: "/v1/byok/{id}/disable", idempotent: true, module: "account-billing", pathParams: ["id"] },
  "byok.revoke": { method: "DELETE", path: "/v1/byok/{id}", idempotent: true, module: "account-billing", pathParams: ["id"] },
} as const satisfies Record<string, RouteDef>;

export type Capability = keyof typeof ROUTES;

/**
 * Resolve a capability to its canonical {method, path}, substituting any
 * `{id}`-style path params. Throws if a required param is missing.
 */
export function resolveRoute(
  capability: Capability,
  pathParams?: Record<string, string>,
): { method: RouteDef["method"]; path: string; idempotent: boolean } {
  const def = ROUTES[capability] as RouteDef;
  let path = def.path;
  for (const p of def.pathParams ?? []) {
    const v = pathParams?.[p];
    if (v === undefined || v === "") {
      throw new Error(`route ${capability} requires path param ${p}`);
    }
    path = path.replace(`{${p}}`, encodeURIComponent(v));
  }
  return { method: def.method, path, idempotent: def.idempotent };
}
