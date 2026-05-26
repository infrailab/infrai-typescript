/** client.analytics — product analytics (track / identify / funnel / cohort). */
import type { HttpTransport } from "../transport/http.js";

export interface AnalyticsEvent {
  event: string;
  distinct_id: string;
  properties?: Record<string, unknown>;
  timestamp?: string;
}

export class AnalyticsClient {
  constructor(private readonly t: HttpTransport) {}

  async track(ev: AnalyticsEvent | AnalyticsEvent[]): Promise<{ ok: boolean; accepted: number }> {
    const r = await this.t.request<{ ok: boolean; accepted: number }>({
      method: "POST",
      path: "/v1/analytics/track",
      body: Array.isArray(ev) ? { events: ev } : { events: [ev] },
      module: "analytics",
    });
    return r.data;
  }

  async identify(opts: { distinct_id: string; user_id?: string; traits?: Record<string, unknown> }): Promise<{ ok: boolean }> {
    const r = await this.t.request<{ ok: boolean }>({
      method: "POST",
      path: "/v1/analytics/identify",
      body: opts,
      module: "analytics",
    });
    return r.data;
  }

  async funnel(opts: { steps: string[]; from: string; to: string; segment?: string }): Promise<{ steps: Array<{ event: string; count: number; conversion_pct: number }> }> {
    const r = await this.t.request<{ steps: Array<{ event: string; count: number; conversion_pct: number }> }>({
      method: "POST",
      path: "/v1/analytics/funnel",
      body: opts,
      module: "analytics",
    });
    return r.data;
  }

  async cohort(opts: { definition: { event: string; filter?: Record<string, unknown> }; from: string; to: string }): Promise<{ buckets: Array<{ bucket: string; size: number }> }> {
    const r = await this.t.request<{ buckets: Array<{ bucket: string; size: number }> }>({
      method: "POST",
      path: "/v1/analytics/cohort",
      body: opts,
      module: "analytics",
    });
    return r.data;
  }
}
