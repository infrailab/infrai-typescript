/**
 * BYOK (Bring Your Own Key) registration helper.
 *
 * Lets callers register / rotate / disable / test their own vendor keys
 * (OpenAI / Anthropic / Tencent SMS / etc.) so kernel can dispatch through
 * the user's key instead of Infrai's shared pool.
 */
import type { HttpTransport } from "./transport/http.js";

export type ByokProvider =
  | "openai"
  | "anthropic"
  | "google"
  | "azure_openai"
  | "twilio"
  | "aliyun_sms"
  | "tencent_sms"
  | "plivo"
  | "aws_s3"
  | "cloudflare_r2"
  | "tencent_cos"
  | "aliyun_oss";

export interface ByokKey {
  byok_id: string;
  provider: ByokProvider | string;
  alias: string;
  state: "active" | "test_failed" | "disabled" | "revoked";
  created_at: string;
  test_result?: { ok: boolean; latency_ms?: number; error?: string };
}

export interface ByokRegisterOptions {
  provider: ByokProvider | string;
  alias: string;
  credentials: Record<string, string>;
  project_id?: string;
  idempotency_key?: string;
}

export class ByokClient {
  constructor(private readonly t: HttpTransport) {}

  async register(opts: ByokRegisterOptions): Promise<ByokKey> {
    const r = await this.t.request<ByokKey>({
      method: "POST",
      path: "/v1/byok",
      body: opts,
      module: "byok",
      ...(opts.idempotency_key ? { idempotencyKey: opts.idempotency_key } : {}),
    });
    return r.data;
  }

  async list(): Promise<{ items: ByokKey[] }> {
    const r = await this.t.request<{ items: ByokKey[] }>({
      method: "GET",
      path: "/v1/byok",
      module: "byok",
    });
    return r.data;
  }

  async test(byokId: string): Promise<{ ok: boolean; latency_ms?: number; error?: string }> {
    const r = await this.t.request<{ ok: boolean; latency_ms?: number; error?: string }>({
      method: "POST",
      path: `/v1/byok/${encodeURIComponent(byokId)}/test`,
      body: {},
      module: "byok",
    });
    return r.data;
  }

  async disable(byokId: string): Promise<{ ok: boolean }> {
    const r = await this.t.request<{ ok: boolean }>({
      method: "POST",
      path: `/v1/byok/${encodeURIComponent(byokId)}/disable`,
      body: {},
      module: "byok",
    });
    return r.data;
  }

  async revoke(byokId: string): Promise<{ ok: boolean }> {
    const r = await this.t.request<{ ok: boolean }>({
      method: "DELETE",
      path: `/v1/byok/${encodeURIComponent(byokId)}`,
      module: "byok",
    });
    return r.data;
  }
}
