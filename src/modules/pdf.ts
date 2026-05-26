/** client.pdf — generate / merge / split / ocr / watermark. */
import type { HttpTransport } from "../transport/http.js";

export interface PdfGenerateOptions {
  template_id?: string;
  template_vars?: Record<string, unknown>;
  html?: string;
  url?: string;
  format?: "A4" | "Letter" | "Legal";
  orientation?: "portrait" | "landscape";
  margin?: { top?: string; bottom?: string; left?: string; right?: string };
  idempotency_key?: string;
}

export interface PdfResult { pdf_url: string; bytes: number; pages: number }

export class PdfClient {
  constructor(private readonly t: HttpTransport) {}

  async generate(opts: PdfGenerateOptions): Promise<PdfResult> {
    const r = await this.t.request<PdfResult>({
      method: "POST",
      path: "/v1/pdf/generate",
      body: opts,
      module: "pdf",
      ...(opts.idempotency_key ? { idempotencyKey: opts.idempotency_key } : {}),
    });
    return r.data;
  }

  async merge(opts: { urls: string[] }): Promise<PdfResult> {
    const r = await this.t.request<PdfResult>({
      method: "POST",
      path: "/v1/pdf/merge",
      body: opts,
      module: "pdf",
    });
    return r.data;
  }

  async split(opts: { url: string; ranges: string[] }): Promise<{ parts: PdfResult[] }> {
    const r = await this.t.request<{ parts: PdfResult[] }>({
      method: "POST",
      path: "/v1/pdf/split",
      body: opts,
      module: "pdf",
    });
    return r.data;
  }

  async ocr(opts: { url: string; language?: string }): Promise<{ text: string; pages: Array<{ text: string }> }> {
    const r = await this.t.request<{ text: string; pages: Array<{ text: string }> }>({
      method: "POST",
      path: "/v1/pdf/ocr",
      body: opts,
      module: "pdf",
    });
    return r.data;
  }

  async watermark(opts: { url: string; text?: string; image_url?: string; opacity?: number }): Promise<PdfResult> {
    const r = await this.t.request<PdfResult>({
      method: "POST",
      path: "/v1/pdf/watermark",
      body: opts,
      module: "pdf",
    });
    return r.data;
  }
}
