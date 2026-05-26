/** client.realtime — token / channel / publish. */
import type { HttpTransport } from "../transport/http.js";

export interface RealtimeTokenOptions {
  user_id?: string;
  channels?: string[];
  capabilities?: Array<"publish" | "subscribe" | "presence" | "history">;
  ttl_seconds?: number;
}

export interface RealtimeToken {
  token: string;
  client_id: string;
  expires_at: string;
  endpoint: string;
}

export class RealtimeClient {
  constructor(private readonly t: HttpTransport) {}

  async token(opts: RealtimeTokenOptions = {}): Promise<RealtimeToken> {
    const r = await this.t.request<RealtimeToken>({
      method: "POST",
      path: "/v1/realtime/token",
      body: opts,
      module: "realtime",
    });
    return r.data;
  }

  channel = {
    create: async (opts: { name: string; type?: "public" | "private" | "presence" }): Promise<{ channel_id: string; name: string; type: string }> => {
      const r = await this.t.request<{ channel_id: string; name: string; type: string }>({
        method: "POST",
        path: "/v1/realtime/channels",
        body: opts,
        module: "realtime",
      });
      return r.data;
    },
    delete: async (channel: string): Promise<{ ok: boolean }> => {
      const r = await this.t.request<{ ok: boolean }>({
        method: "DELETE",
        path: `/v1/realtime/channels/${encodeURIComponent(channel)}`,
        module: "realtime",
      });
      return r.data;
    },
  };

  async publish(opts: { channel: string; event: string; data: unknown; idempotency_key?: string }): Promise<{ message_id: string }> {
    const r = await this.t.request<{ message_id: string }>({
      method: "POST",
      path: "/v1/realtime/publish",
      body: opts,
      module: "realtime",
      ...(opts.idempotency_key ? { idempotencyKey: opts.idempotency_key } : {}),
    });
    return r.data;
  }
}
