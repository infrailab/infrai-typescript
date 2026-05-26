/** client.sms — SMS send + status. */
import type { HttpTransport } from "../transport/http.js";

export interface SmsSendOptions {
  to: string;
  from?: string;
  body?: string;
  template_id?: string;
  template_vars?: Record<string, unknown>;
  vendor?: string;
  region?: string;
  retention_days?: number;
  idempotency_key?: string;
}

export interface SmsRecord {
  sms_id: string;
  to: string;
  state: "queued" | "sent" | "delivered" | "failed" | "suppressed";
  vendor: string;
  segments: number;
  created_at: string;
  delivered_at?: string;
}

export class SmsClient {
  constructor(private readonly t: HttpTransport) {}

  async send(opts: SmsSendOptions): Promise<SmsRecord> {
    const r = await this.t.request<SmsRecord>({
      method: "POST",
      path: "/v1/sms/send",
      body: opts,
      module: "sms",
      ...(opts.idempotency_key ? { idempotencyKey: opts.idempotency_key } : {}),
    });
    return r.data;
  }

  async status(smsId: string): Promise<SmsRecord> {
    const r = await this.t.request<SmsRecord>({
      method: "GET",
      path: `/v1/sms/${encodeURIComponent(smsId)}`,
      module: "sms",
    });
    return r.data;
  }

  async list(q: { project_id?: string; state?: string; limit?: number; cursor?: string } = {}): Promise<{ items: SmsRecord[]; next_cursor?: string }> {
    const r = await this.t.request<{ items: SmsRecord[]; next_cursor?: string }>({
      method: "GET",
      path: "/v1/sms",
      query: q,
      module: "sms",
    });
    return r.data;
  }
}
