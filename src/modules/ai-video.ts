/** client.video — AI video generation. */
import type { HttpTransport } from "../transport/http.js";

export interface VideoGenerateOptions {
  prompt: string;
  reference_image_url?: string;
  duration_seconds?: number;
  aspect?: "16:9" | "9:16" | "1:1";
  model?: string;
  vendor?: string;
  idempotency_key?: string;
}

export interface VideoJob {
  job_id: string;
  state: "queued" | "running" | "succeeded" | "failed" | "cancelled";
  video_url?: string;
  thumbnail_url?: string;
  error?: { code: string; message: string };
}

export class VideoClient {
  constructor(private readonly t: HttpTransport) {}

  async generate(opts: VideoGenerateOptions): Promise<VideoJob> {
    const r = await this.t.request<VideoJob>({
      method: "POST",
      path: "/v1/video/generate",
      body: opts,
      module: "ai-video",
      ...(opts.idempotency_key ? { idempotencyKey: opts.idempotency_key } : {}),
    });
    return r.data;
  }

  async status(jobId: string): Promise<VideoJob> {
    const r = await this.t.request<VideoJob>({
      method: "GET",
      path: `/v1/video/jobs/${encodeURIComponent(jobId)}`,
      module: "ai-video",
    });
    return r.data;
  }

  async cancel(jobId: string): Promise<{ ok: boolean }> {
    const r = await this.t.request<{ ok: boolean }>({
      method: "POST",
      path: `/v1/video/jobs/${encodeURIComponent(jobId)}/cancel`,
      body: {},
      module: "ai-video",
    });
    return r.data;
  }
}
