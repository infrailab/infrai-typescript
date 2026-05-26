/** client.billing — charge / refund. */
import type { HttpTransport } from "../transport/http.js";

export interface ChargeOptions {
  amount: number;
  currency: string;
  customer_id?: string;
  payment_method_id?: string;
  description?: string;
  capture?: boolean;
  idempotency_key?: string;
}

export interface Charge {
  charge_id: string;
  amount: number;
  currency: string;
  state: "pending" | "succeeded" | "failed" | "refunded" | "disputed";
  customer_id?: string;
  payment_method_id?: string;
}

export interface Refund {
  refund_id: string;
  charge_id: string;
  amount: number;
  state: "pending" | "succeeded" | "failed";
}

export class BillingClient {
  constructor(private readonly t: HttpTransport) {}

  async charge(opts: ChargeOptions): Promise<Charge> {
    const r = await this.t.request<Charge>({
      method: "POST",
      path: "/v1/billing/charges",
      body: opts,
      module: "billing",
      ...(opts.idempotency_key ? { idempotencyKey: opts.idempotency_key } : {}),
    });
    return r.data;
  }

  async getCharge(chargeId: string): Promise<Charge> {
    const r = await this.t.request<Charge>({
      method: "GET",
      path: `/v1/billing/charges/${encodeURIComponent(chargeId)}`,
      module: "billing",
    });
    return r.data;
  }

  async refund(opts: { charge_id: string; amount?: number; reason?: string; idempotency_key?: string }): Promise<Refund> {
    const r = await this.t.request<Refund>({
      method: "POST",
      path: "/v1/billing/refunds",
      body: opts,
      module: "billing",
      ...(opts.idempotency_key ? { idempotencyKey: opts.idempotency_key } : {}),
    });
    return r.data;
  }

}
