/** client.account — account tier / balance / topup. */
import type { HttpTransport } from "../transport/http.js";

export interface AccountSummary {
  account_id: string;
  kind: "anonymous" | "email";
  status: "active" | "frozen" | "deleted" | "absorbed";
  tier: string;
  balance_usd: number;
  created_at: string;
}

export interface TopupOptions {
  amount_usd: number;
  payment_method_id?: string;
  return_url?: string;
  idempotency_key?: string;
}

export interface TopupRecord {
  topup_id: string;
  amount_usd: number;
  state: "pending" | "succeeded" | "failed" | "requires_2fa";
  client_secret?: string;
  next_action_url?: string;
}

export class AccountClient {
  constructor(private readonly t: HttpTransport) {}

  async get(): Promise<AccountSummary> {
    const r = await this.t.request<AccountSummary>({
      method: "GET",
      path: "/v1/account",
      module: "account-billing",
    });
    return r.data;
  }

  async balance(): Promise<{ balance_usd: number; currency: string }> {
    const r = await this.t.request<{ balance_usd: number; currency: string }>({
      method: "GET",
      path: "/v1/account/balance",
      module: "account-billing",
    });
    return r.data;
  }

  tier = {
    upgrade: async (target_tier: string): Promise<AccountSummary> => {
      const r = await this.t.request<AccountSummary>({
        method: "POST",
        path: "/v1/account/tier/upgrade",
        body: { target_tier },
        module: "account-billing",
      });
      return r.data;
    },
  };

  async topup(opts: TopupOptions): Promise<TopupRecord> {
    const r = await this.t.request<TopupRecord>({
      method: "POST",
      path: "/v1/account/topup",
      body: opts,
      module: "account-billing",
      ...(opts.idempotency_key ? { idempotencyKey: opts.idempotency_key } : {}),
    });
    return r.data;
  }
}
