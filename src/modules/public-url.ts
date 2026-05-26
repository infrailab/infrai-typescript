/** client.publicUrl — public URL / tunnel surface. */
import type { HttpTransport } from "../transport/http.js";

export interface PublicUrlCreateOptions {
  subdomain?: string;
  port?: number;
  ttl_seconds?: number;
  auth?: { kind: "none" | "basic" | "bearer"; secret?: string };
  region?: string;
  idempotency_key?: string;
}

export interface PublicUrlRecord {
  url_id: string;
  url: string;
  subdomain: string;
  port?: number;
  state: "active" | "claimed" | "expired";
  created_at: string;
  expires_at?: string;
}

export class PublicUrlClient {
  constructor(private readonly t: HttpTransport) {}

  async create(opts: PublicUrlCreateOptions = {}): Promise<PublicUrlRecord> {
    const r = await this.t.request<PublicUrlRecord>({
      method: "POST",
      path: "/v1/public-url",
      body: opts,
      module: "public-url",
      ...(opts.idempotency_key ? { idempotencyKey: opts.idempotency_key } : {}),
    });
    return r.data;
  }

  async claim(urlId: string): Promise<PublicUrlRecord> {
    const r = await this.t.request<PublicUrlRecord>({
      method: "POST",
      path: `/v1/public-url/${encodeURIComponent(urlId)}/claim`,
      body: {},
      module: "public-url",
    });
    return r.data;
  }

  async get(urlId: string): Promise<PublicUrlRecord> {
    const r = await this.t.request<PublicUrlRecord>({
      method: "GET",
      path: `/v1/public-url/${encodeURIComponent(urlId)}`,
      module: "public-url",
    });
    return r.data;
  }

  async delete(urlId: string): Promise<{ ok: boolean }> {
    const r = await this.t.request<{ ok: boolean }>({
      method: "DELETE",
      path: `/v1/public-url/${encodeURIComponent(urlId)}`,
      module: "public-url",
    });
    return r.data;
  }
}
