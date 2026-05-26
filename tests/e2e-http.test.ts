/**
 * Real-HTTP E2E — the TS SDK driven over an actual TCP socket against an
 * embedded Node `http` mock gateway. Unlike the unit tests (which inject a
 * mocked fetch), these exercise the *real* network path: URL building,
 * Bearer auth, Idempotency-Key header, canonical-body wire bytes, Result /
 * Error envelope parsing, retry/backoff, and idempotent replay.
 *
 * Self-contained: the mock gateway is an in-process Node http server bound to
 * 127.0.0.1:0 (ephemeral port). The SDK uses the runtime's global `fetch`
 * (Node 20+/Bun/Deno) — no transport mocking — so this validates the genuine
 * fetch transport. Never contacts a real vendor.
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import http from "node:http";
import { AddressInfo } from "node:net";
import { InfraiClient, InfraiError } from "../src/index.js";

interface CapturedCall {
  method: string;
  path: string;
  query: string;
  authorization: string | undefined;
  idempotencyKey: string | undefined;
  contentType: string | undefined;
  clientLang: string | undefined;
  clientVersion: string | undefined;
  requestId: string | undefined;
  attempt: string | undefined;
  userAgent: string | undefined;
  rawBody: string; // exact wire bytes as UTF-8
  endsWithLF: boolean;
}

// ---------------------------------------------------------------------------
// Embedded canonical mock gateway
// ---------------------------------------------------------------------------
const calls: CapturedCall[] = [];
const idemStore = new Map<string, Record<string, unknown>>();
// fault injection: how many more times a path should fail before succeeding
const fail500Remaining = { count: 0 };

let server: http.Server;
let baseUrl = "";

function reply(
  res: http.ServerResponse,
  status: number,
  obj: unknown,
  extra: Record<string, string> = {},
): void {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    "Content-Type": "application/json",
    "x-infrai-request-id": "req_srv_" + Math.random().toString(36).slice(2, 8),
    "x-infrai-trace-id": "trace_srv_abc",
    ...extra,
  });
  res.end(body);
}

beforeAll(async () => {
  server = http.createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on("data", (c) => chunks.push(c as Buffer));
    req.on("end", () => {
      const raw = Buffer.concat(chunks);
      const u = new URL(req.url ?? "/", "http://127.0.0.1");
      const auth = req.headers["authorization"] as string | undefined;
      const idem = req.headers["idempotency-key"] as string | undefined;

      calls.push({
        method: req.method ?? "GET",
        path: u.pathname,
        query: u.search,
        authorization: auth,
        idempotencyKey: idem,
        contentType: req.headers["content-type"] as string | undefined,
        clientLang: req.headers["x-infrai-client-lang"] as string | undefined,
        clientVersion: req.headers["x-infrai-client-version"] as string | undefined,
        requestId: req.headers["x-infrai-request-id"] as string | undefined,
        attempt: req.headers["x-infrai-attempt"] as string | undefined,
        userAgent: req.headers["user-agent"] as string | undefined,
        rawBody: raw.toString("utf8"),
        endsWithLF: raw.length > 0 && raw[raw.length - 1] === 0x0a,
      });

      // Auth gate — every endpoint requires a Bearer token.
      if (!auth || !auth.startsWith("Bearer ")) {
        return reply(res, 401, { error: { code: "UNAUTHORIZED", message: "missing bearer" } });
      }

      // ---- Fault-injection routes ----
      if (u.pathname === "/v1/_fault/flaky500") {
        if (fail500Remaining.count > 0) {
          fail500Remaining.count -= 1;
          return reply(res, 503, { error: { code: "VENDOR_DOWN", message: "transient" } });
        }
        return reply(res, 200, { ok: true, recovered: true });
      }
      if (u.pathname === "/v1/_fault/429") {
        return reply(
          res,
          429,
          { error: { code: "RATE_LIMIT_USER", message: "slow down" } },
          { "retry-after": "2" },
        );
      }
      if (u.pathname === "/v1/_fault/401") {
        return reply(res, 401, { error: { code: "UNAUTHORIZED", message: "bad key" } });
      }
      if (u.pathname === "/v1/_fault/400") {
        return reply(res, 400, {
          error: { code: "INVALID_ARGUMENT", message: "bad field", param: "amount_usd" },
        });
      }

      // ---- Idempotency replay ----
      if (idem && idemStore.has(idem)) {
        const prev = idemStore.get(idem)!;
        return reply(res, 200, { ...prev, idempotent_replay: true });
      }

      // ---- Generic canonical success echo ----
      const result: Record<string, unknown> = {
        ok: true,
        echo_path: u.pathname,
        echo_method: req.method,
        echo_query: u.search,
        received_body: raw.length ? JSON.parse(raw.toString("utf8")) : null,
        idempotent_replay: false,
        // a couple of typed fields so module return-shape parsing has something to read
        balance_usd: 42.5,
        currency: "USD",
      };
      if (idem) idemStore.set(idem, result);
      reply(res, 200, result);
    });
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

function newClient(maxRetries = 0): InfraiClient {
  // NOTE: no fetchImpl — uses the runtime's real global fetch over a real socket.
  return new InfraiClient({ apiKey: "ifr_sk_e2e_xyz", baseUrl, maxRetries });
}

function lastCall(): CapturedCall {
  return calls[calls.length - 1]!;
}

// ===========================================================================
// Cross-cutting transport invariants
// ===========================================================================
describe("e2e-http / transport invariants (real fetch)", () => {
  it("sends Bearer auth + client headers + request id on a GET", async () => {
    const c = newClient();
    await c.account.get();
    const call = lastCall();
    expect(call.method).toBe("GET");
    expect(call.path).toBe("/v1/account");
    expect(call.authorization).toBe("Bearer ifr_sk_e2e_xyz");
    expect(call.clientLang).toBe("ts");
    expect(call.clientVersion).toBeTruthy();
    expect(call.userAgent).toMatch(/^infrai-ts\//);
    expect(call.requestId).toMatch(/^[0-9a-f-]{36}$/);
    expect(call.attempt).toBe("0");
  });

  it("canonical body on the wire is sorted, compact, LF-terminated, and has NO idempotency_key (OBS-1)", async () => {
    const c = newClient();
    await c.realtime.publish({ channel: "c1", event: "e", data: { z: 1, a: 2 }, idempotency_key: "wire-1" });
    const call = lastCall();
    expect(call.endsWithLF).toBe(true);
    // Contract §3 (OBS-1 fix): idempotency_key is stripped from the body and sent
    // header-only. Body keys sorted recursively (channel<data<event; nested a<z),
    // compact, no idempotency_key field.
    expect(call.rawBody).toBe('{"channel":"c1","data":{"a":2,"z":1},"event":"e"}\n');
    expect(call.contentType).toBe("application/json; charset=utf-8");
    // the in-body key was adopted as the Idempotency-Key header
    expect(call.idempotencyKey).toBe("wire-1");
  });

  it("attaches Idempotency-Key header for write methods", async () => {
    const c = newClient();
    await c.account.topup({ amount_usd: 5, idempotency_key: "idem-hdr-1" });
    const call = lastCall();
    expect(call.method).toBe("POST");
    expect(call.idempotencyKey).toBe("idem-hdr-1");
  });

  it("auto-generates an Idempotency-Key when none is supplied (write)", async () => {
    const c = newClient();
    await c.email.send({ to: "x@y.com", subject: "hi", text: "yo" });
    const call = lastCall();
    expect(call.idempotencyKey).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("does NOT attach Idempotency-Key on GET reads", async () => {
    const c = newClient();
    await c.account.balance();
    const call = lastCall();
    expect(call.method).toBe("GET");
    expect(call.idempotencyKey).toBeUndefined();
  });

  it("encodes query parameters on list endpoints", async () => {
    const c = newClient();
    await c.email.list({ project_id: "proj 1", state: "delivered", limit: 10 });
    const call = lastCall();
    expect(call.path).toBe("/v1/email");
    expect(call.query).toContain("project_id=proj%201");
    expect(call.query).toContain("state=delivered");
    expect(call.query).toContain("limit=10");
  });

  it("parses the Result envelope into typed data", async () => {
    const c = newClient();
    const r = await c.account.balance();
    expect(r.balance_usd).toBe(42.5);
    expect(r.currency).toBe("USD");
  });
});

// ===========================================================================
// Error envelope + retry/backoff
// ===========================================================================
describe("e2e-http / error mapping + retry (real fetch)", () => {
  it("maps a 400 Error envelope to a non-retryable InfraiError with param", async () => {
    const c = newClient(3);
    const before = calls.length;
    await expect(
      c.transport.request({ method: "GET", path: "/v1/_fault/400", module: "test" }),
    ).rejects.toMatchObject({ code: "INVALID_ARGUMENT", httpStatus: 400, param: "amount_usd" });
    // non-retryable → exactly one attempt despite maxRetries=3
    expect(calls.length - before).toBe(1);
  });

  it("maps a 401 to UNAUTHORIZED (non-retryable)", async () => {
    const c = newClient(2);
    let caught: InfraiError | undefined;
    try {
      await c.transport.request({ method: "GET", path: "/v1/_fault/401", module: "test" });
    } catch (e) {
      caught = e as InfraiError;
    }
    expect(caught).toBeInstanceOf(InfraiError);
    expect(caught!.code).toBe("UNAUTHORIZED");
    expect(caught!.retryable).toBe(false);
  });

  it("retries a transient 5xx (VENDOR_DOWN) and eventually succeeds", async () => {
    const c = newClient(3);
    fail500Remaining.count = 2; // fail twice, then succeed
    const before = calls.length;
    const r = await c.transport.request<{ ok: boolean; recovered: boolean }>({
      method: "GET",
      path: "/v1/_fault/flaky500",
      module: "test",
    });
    expect(r.data.recovered).toBe(true);
    // 2 failures + 1 success = 3 real HTTP round-trips
    expect(calls.length - before).toBe(3);
  });

  it("parses Retry-After header into retryAfterMs on a 429", async () => {
    const c = newClient(0); // no retry — inspect the raised error directly
    let caught: InfraiError | undefined;
    try {
      await c.transport.request({ method: "GET", path: "/v1/_fault/429", module: "test" });
    } catch (e) {
      caught = e as InfraiError;
    }
    expect(caught!.code).toBe("RATE_LIMIT_USER");
    expect(caught!.httpStatus).toBe(429);
    // Retry-After: 2  ->  2000ms  (regression guard for the header-parse fix)
    expect(caught!.retryAfterMs).toBe(2000);
  });

  it("honors Retry-After backoff timing when retrying a 429", async () => {
    const c = newClient(1);
    const before = calls.length;
    const t0 = Date.now();
    await expect(
      c.transport.request({ method: "GET", path: "/v1/_fault/429", module: "test" }),
    ).rejects.toMatchObject({ code: "RATE_LIMIT_USER" });
    const elapsed = Date.now() - t0;
    // one retry consumed → two HTTP hits
    expect(calls.length - before).toBe(2);
    // sleepWithJitter scales 2000ms by [0.5,1.5) → at least ~1000ms of real wait
    expect(elapsed).toBeGreaterThanOrEqual(900);
  });
});

// ===========================================================================
// Idempotency replay
// ===========================================================================
describe("e2e-http / idempotency replay (real fetch)", () => {
  it("same Idempotency-Key returns idempotent_replay on the second write", async () => {
    const c = newClient();
    const k = "replay-key-77";
    const first = await c.transport.request<{ idempotent_replay: boolean }>({
      method: "POST",
      path: "/v1/account/topup",
      body: { amount_usd: 10 },
      idempotencyKey: k,
      module: "account-billing",
    });
    const second = await c.transport.request<{ idempotent_replay: boolean }>({
      method: "POST",
      path: "/v1/account/topup",
      body: { amount_usd: 10 },
      idempotencyKey: k,
      module: "account-billing",
    });
    expect(first.data.idempotent_replay).toBe(false);
    expect(second.data.idempotent_replay).toBe(true);
  });
});

// ===========================================================================
// Per-module API coverage matrix — one representative call per module, all
// over real HTTP, asserting method + path land correctly on the wire.
// ===========================================================================
describe("e2e-http / 14 GA modules + account coverage (real fetch)", () => {
  it("ai-runtime: chat POST /v1/ai/chat with normalized messages", async () => {
    const c = newClient();
    const r = await c.ai.chat({ messages: "hello", model: "gpt-4o" });
    expect(r).toBeDefined();
    const call = lastCall();
    expect(call.method).toBe("POST");
    expect(call.path).toBe("/v1/ai/chat");
    // string messages normalized to [{role,content}], idempotency_key/stream/signal stripped
    expect(call.rawBody).toBe('{"messages":[{"content":"hello","role":"user"}],"model":"gpt-4o"}\n');
  });

  it("ai-runtime: embed / vision / tts / asr / liveToken POST routes", async () => {
    const c = newClient();
    await c.ai.embed({ input: "x" });
    expect(lastCall().path).toBe("/v1/ai/embed");
    await c.ai.vision({ prompt: "p", images: [{ url: "u" }] });
    expect(lastCall().path).toBe("/v1/ai/vision");
    await c.ai.tts({ input: "say" });
    expect(lastCall().path).toBe("/v1/ai/tts");
    await c.ai.asr({ audio: { url: "a" } });
    expect(lastCall().path).toBe("/v1/ai/asr");
    await c.ai.liveToken({ model: "rt" });
    // canonical SSOT path (ai.realtime.token), was hand-written /v1/ai/live/token
    expect(lastCall().path).toBe("/v1/ai/realtime/token");
  });

  it("comm-email: send / get / list / update / cancel / verifyDomain", async () => {
    const c = newClient();
    await c.email.send({ to: "a@b.com", subject: "s", text: "t" });
    expect([lastCall().method, lastCall().path]).toEqual(["POST", "/v1/email/send"]);
    await c.email.get("em_1");
    expect([lastCall().method, lastCall().path]).toEqual(["GET", "/v1/email/em_1"]);
    await c.email.update("em_1", { retention_days: 7 });
    expect([lastCall().method, lastCall().path]).toEqual(["PATCH", "/v1/email/em_1"]);
    await c.email.cancel("em_1");
    expect([lastCall().method, lastCall().path]).toEqual(["POST", "/v1/email/em_1/cancel"]);
    await c.email.verifyDomain("ex.com");
    expect(lastCall().path).toBe("/v1/email/domains/verify");
  });

  it("sms: send / status / list", async () => {
    const c = newClient();
    await c.sms.send({ to: "+1555", body: "hi" });
    expect([lastCall().method, lastCall().path]).toEqual(["POST", "/v1/sms/send"]);
    await c.sms.status("sms_1");
    expect([lastCall().method, lastCall().path]).toEqual(["GET", "/v1/sms/sms_1"]);
    await c.sms.list({ limit: 5 });
    expect(lastCall().path).toBe("/v1/sms");
  });

  it("scheduling (jobs): cron create + runs list", async () => {
    const c = newClient();
    await c.job.cron.create({ name: "nightly", schedule: "0 0 * * *", url: "https://x/y" });
    expect([lastCall().method, lastCall().path]).toEqual(["POST", "/v1/scheduling/cron"]);
    await c.job.run.list({});
    expect(lastCall().path).toBe("/v1/scheduling/runs");
  });

  it("observability: track / span / metric / captureError", async () => {
    const c = newClient();
    await c.observability.track({ event: "evt", properties: {} });
    expect(lastCall().path).toBe("/v1/observability/events");
    await c.observability.span({ name: "sp", trace_id: "t", span_id: "s", start_ms: 1, end_ms: 2 });
    expect(lastCall().path).toBe("/v1/observability/spans");
    await c.observability.metric({ name: "m", value: 1 });
    expect(lastCall().path).toBe("/v1/observability/metrics");
    await c.observability.captureError({ message: "boom" });
    expect(lastCall().path).toBe("/v1/observability/errors");
  });

  it("public-url: create / get / claim / delete", async () => {
    const c = newClient();
    await c.publicUrl.create({});
    expect([lastCall().method, lastCall().path]).toEqual(["POST", "/v1/public-url"]);
    await c.publicUrl.get("url_1");
    expect([lastCall().method, lastCall().path]).toEqual(["GET", "/v1/public-url/url_1"]);
    await c.publicUrl.claim("url_1");
    expect([lastCall().method, lastCall().path]).toEqual(["POST", "/v1/public-url/url_1/claim"]);
    await c.publicUrl.delete("url_1");
    expect([lastCall().method, lastCall().path]).toEqual(["DELETE", "/v1/public-url/url_1"]);
  });

  it("account-billing: get / balance / tier.upgrade / topup", async () => {
    const c = newClient();
    await c.account.get();
    expect(lastCall().path).toBe("/v1/account");
    await c.account.balance();
    expect(lastCall().path).toBe("/v1/account/balance");
    await c.account.tier.upgrade("pro");
    expect([lastCall().method, lastCall().path]).toEqual(["POST", "/v1/account/tier/upgrade"]);
    await c.account.topup({ amount_usd: 20 });
    expect(lastCall().path).toBe("/v1/account/topup");
  });

  it("captcha: verify / widget", async () => {
    const c = newClient();
    await c.captcha.verify({ token: "tk" });
    expect([lastCall().method, lastCall().path]).toEqual(["POST", "/v1/captcha/verify"]);
    await c.captcha.widget({});
    expect(lastCall().path).toBe("/v1/captcha/widgets");
  });

  it("pdf: generate / merge / split / ocr / watermark", async () => {
    const c = newClient();
    await c.pdf.generate({ html: "<p>x</p>" });
    expect(lastCall().path).toBe("/v1/pdf/generate");
    await c.pdf.merge({ urls: ["a", "b"] });
    expect(lastCall().path).toBe("/v1/pdf/merge");
    await c.pdf.split({ url: "u", ranges: ["1-2"] });
    expect(lastCall().path).toBe("/v1/pdf/split");
    await c.pdf.ocr({ url: "u" });
    expect(lastCall().path).toBe("/v1/pdf/ocr");
    await c.pdf.watermark({ url: "u", text: "w" });
    expect(lastCall().path).toBe("/v1/pdf/watermark");
  });

  it("image-process: process / metadata", async () => {
    const c = newClient();
    await c.image.process({ input: { url: "u" }, ops: [{ op: "resize", width: 10 }] });
    expect(lastCall().path).toBe("/v1/image/process");
    await c.image.metadata({ input: { url: "u" } });
    expect(lastCall().path).toBe("/v1/image/metadata");
  });

  it("realtime: token / channel.create / channel.delete / publish", async () => {
    const c = newClient();
    await c.realtime.token({});
    expect([lastCall().method, lastCall().path]).toEqual(["POST", "/v1/realtime/token"]);
    await c.realtime.channel.create({ name: "ch" });
    expect([lastCall().method, lastCall().path]).toEqual(["POST", "/v1/realtime/channels"]);
    await c.realtime.channel.delete("ch");
    expect([lastCall().method, lastCall().path]).toEqual(["DELETE", "/v1/realtime/channels/ch"]);
    await c.realtime.publish({ channel: "ch", event: "e", data: {} });
    expect([lastCall().method, lastCall().path]).toEqual(["POST", "/v1/realtime/publish"]);
  });

  it("storage: bucket.create / bucket.list / object.put / presign", async () => {
    const c = newClient();
    await c.storage.bucket.create({ bucket: "b1" });
    expect([lastCall().method, lastCall().path]).toEqual(["POST", "/v1/storage/buckets"]);
    await c.storage.bucket.list();
    expect([lastCall().method, lastCall().path]).toEqual(["GET", "/v1/storage/buckets"]);
    await c.storage.object.presign({ bucket: "b1", key: "k1", method: "PUT" });
    expect([lastCall().method, lastCall().path]).toEqual([
      "POST",
      "/v1/storage/buckets/b1/objects/k1/presign",
    ]);
  });

  it("ai-video: generate / status / cancel", async () => {
    const c = newClient();
    await c.video.generate({ prompt: "p" });
    expect([lastCall().method, lastCall().path]).toEqual(["POST", "/v1/video/generate"]);
    await c.video.status("job_1");
    expect([lastCall().method, lastCall().path]).toEqual(["GET", "/v1/video/jobs/job_1"]);
    await c.video.cancel("job_1");
    expect([lastCall().method, lastCall().path]).toEqual(["POST", "/v1/video/jobs/job_1/cancel"]);
  });

  it("billing: charge / getCharge / refund", async () => {
    const c = newClient();
    await c.billing.charge({ amount: 100, currency: "usd", payment_method_id: "pm_1" });
    expect([lastCall().method, lastCall().path]).toEqual(["POST", "/v1/billing/charges"]);
    await c.billing.getCharge("ch_1");
    expect([lastCall().method, lastCall().path]).toEqual(["GET", "/v1/billing/charges/ch_1"]);
    await c.billing.refund({ charge_id: "ch_1" });
    expect(lastCall().path).toBe("/v1/billing/refunds");
  });

  it("analytics: track / identify / funnel / cohort", async () => {
    const c = newClient();
    await c.analytics.track({ event: "evt", distinct_id: "u1" });
    expect(lastCall().path).toBe("/v1/analytics/track");
    await c.analytics.identify({ distinct_id: "u1" });
    expect(lastCall().path).toBe("/v1/analytics/identify");
    await c.analytics.funnel({ steps: ["a", "b"], from: "2026-01-01", to: "2026-02-01" });
    expect(lastCall().path).toBe("/v1/analytics/funnel");
    await c.analytics.cohort({ definition: { event: "a" }, from: "2026-01-01", to: "2026-02-01" });
    expect(lastCall().path).toBe("/v1/analytics/cohort");
  });

  it("byok: register / list / test / disable / revoke", async () => {
    const c = newClient();
    await c.byok.register({ provider: "openai", alias: "my-openai", credentials: { api_key: "sk-x" } });
    expect([lastCall().method, lastCall().path]).toEqual(["POST", "/v1/byok"]);
    await c.byok.list();
    expect([lastCall().method, lastCall().path]).toEqual(["GET", "/v1/byok"]);
    await c.byok.test("byok_1");
    expect([lastCall().method, lastCall().path]).toEqual(["POST", "/v1/byok/byok_1/test"]);
    await c.byok.disable("byok_1");
    expect([lastCall().method, lastCall().path]).toEqual(["POST", "/v1/byok/byok_1/disable"]);
    await c.byok.revoke("byok_1");
    expect([lastCall().method, lastCall().path]).toEqual(["DELETE", "/v1/byok/byok_1"]);
  });
});
