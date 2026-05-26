/** client.image — image processing pipeline (process / metadata). */
import type { HttpTransport } from "../transport/http.js";

export interface ImageRef { url?: string; base64?: string; mime?: string }

export interface ImageOpResult { image_url: string; mime: string; width?: number; height?: number; bytes: number }

export class ImageProcessClient {
  constructor(private readonly t: HttpTransport) {}

  /** Run an image pipeline (resize / compress / convert / watermark / rotate / removebg via `ops`). */
  async process(opts: { input: ImageRef; ops?: unknown[]; idempotency_key?: string }): Promise<ImageOpResult> {
    return this._op("/v1/image/process", opts);
  }
  async metadata(opts: { input: ImageRef }): Promise<{ width: number; height: number; mime: string; exif?: Record<string, unknown> }> {
    const r = await this.t.request<{ width: number; height: number; mime: string; exif?: Record<string, unknown> }>({
      method: "POST",
      path: "/v1/image/metadata",
      body: opts,
      module: "image-process",
    });
    return r.data;
  }

  private async _op(path: string, opts: { idempotency_key?: string }): Promise<ImageOpResult> {
    const r = await this.t.request<ImageOpResult>({
      method: "POST",
      path,
      body: opts,
      module: "image-process",
      ...(opts.idempotency_key ? { idempotencyKey: opts.idempotency_key } : {}),
    });
    return r.data;
  }
}
