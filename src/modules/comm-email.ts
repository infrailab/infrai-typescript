/** client.email — transactional email surface. */
import type { HttpTransport } from "../transport/http.js";
import { resolveRoute } from "../routes.js";

export interface EmailSendOptions {
  to: string | string[];
  from?: string;
  subject: string;
  text?: string;
  html?: string;
  cc?: string[];
  bcc?: string[];
  reply_to?: string;
  template_id?: string;
  template_vars?: Record<string, unknown>;
  attachments?: Array<{ filename: string; content: string; mime?: string }>;
  vendor?: string;
  project_id?: string;
  retention_days?: number;
  idempotency_key?: string;
}

export interface EmailRecord {
  email_id: string;
  state: string;
  to: string[];
  subject: string;
  vendor: string;
  created_at: string;
  delivered_at?: string;
  opened_at?: string;
  bounced_at?: string;
}

export class EmailClient {
  constructor(private readonly t: HttpTransport) {}

  async send(opts: EmailSendOptions): Promise<EmailRecord> {
    const route = resolveRoute("email.send");
    const r = await this.t.request<EmailRecord>({
      method: route.method,
      path: route.path,
      body: opts,
      module: "comm-email",
      ...(opts.idempotency_key ? { idempotencyKey: opts.idempotency_key } : {}),
    });
    return r.data;
  }

  async get(emailId: string): Promise<EmailRecord> {
    const route = resolveRoute("email.get", { id: emailId });
    const r = await this.t.request<EmailRecord>({
      method: route.method,
      path: route.path,
      module: "comm-email",
    });
    return r.data;
  }

  async list(query: { project_id?: string; state?: string; limit?: number; cursor?: string } = {}): Promise<{ items: EmailRecord[]; next_cursor?: string }> {
    const route = resolveRoute("email.list");
    const r = await this.t.request<{ items: EmailRecord[]; next_cursor?: string }>({
      method: route.method,
      path: route.path,
      query,
      module: "comm-email",
    });
    return r.data;
  }

  async update(emailId: string, patch: { retention_days?: number; tags?: string[] }): Promise<EmailRecord> {
    const route = resolveRoute("email.update", { id: emailId });
    const r = await this.t.request<EmailRecord>({
      method: route.method,
      path: route.path,
      body: patch,
      module: "comm-email",
    });
    return r.data;
  }

  async cancel(emailId: string): Promise<{ ok: boolean }> {
    const route = resolveRoute("email.cancel", { id: emailId });
    const r = await this.t.request<{ ok: boolean }>({
      method: route.method,
      path: route.path,
      body: {},
      module: "comm-email",
    });
    return r.data;
  }

  async verifyDomain(domain: string): Promise<{ verified: boolean; records: Array<{ type: string; name: string; value: string }> }> {
    const route = resolveRoute("email.domain.verify");
    const r = await this.t.request<{ verified: boolean; records: Array<{ type: string; name: string; value: string }> }>({
      method: route.method,
      path: route.path,
      body: { domain },
      module: "comm-email",
    });
    return r.data;
  }
}
