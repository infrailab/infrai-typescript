/** client.observability — track / span / metric / error capture. */
import type { HttpTransport } from "../transport/http.js";

export interface TrackEvent {
  event: string;
  properties?: Record<string, unknown>;
  user_id?: string;
  distinct_id?: string;
  project_id?: string;
  timestamp?: string;
}

export interface SpanRecord {
  span_id: string;
  parent_id?: string;
  trace_id: string;
  name: string;
  start_ms: number;
  end_ms?: number;
  attributes?: Record<string, unknown>;
}

export interface MetricPoint {
  name: string;
  value: number;
  unit?: string;
  tags?: Record<string, string>;
  timestamp?: string;
}

export class ObservabilityClient {
  constructor(private readonly t: HttpTransport) {}

  async track(ev: TrackEvent): Promise<{ ok: boolean }> {
    const r = await this.t.request<{ ok: boolean }>({
      method: "POST",
      path: "/v1/observability/events",
      body: ev,
      module: "observability",
    });
    return r.data;
  }

  async span(s: SpanRecord): Promise<{ ok: boolean }> {
    const r = await this.t.request<{ ok: boolean }>({
      method: "POST",
      path: "/v1/observability/spans",
      body: s,
      module: "observability",
    });
    return r.data;
  }

  async metric(m: MetricPoint | MetricPoint[]): Promise<{ ok: boolean }> {
    const r = await this.t.request<{ ok: boolean }>({
      method: "POST",
      path: "/v1/observability/metrics",
      body: Array.isArray(m) ? { points: m } : { points: [m] },
      module: "observability",
    });
    return r.data;
  }

  async captureError(err: { code?: string; message: string; stack?: string; tags?: Record<string, string> }): Promise<{ ok: boolean; error_id: string }> {
    const r = await this.t.request<{ ok: boolean; error_id: string }>({
      method: "POST",
      path: "/v1/observability/errors",
      body: err,
      module: "observability",
    });
    return r.data;
  }
}
