/** client.storage — object storage: buckets + objects (put / get / delete / presign). */
import type { HttpTransport } from "../transport/http.js";

export interface Bucket { bucket: string; vendor: string; region: string; created_at: string; acl?: string }
export interface ObjectMeta { key: string; bucket: string; size: number; etag: string; content_type?: string; updated_at: string }
export interface PresignedUrl { url: string; method: string; expires_at: string; headers?: Record<string, string> }

export class StorageClient {
  constructor(private readonly t: HttpTransport) {}

  bucket = {
    create: async (opts: { bucket: string; vendor?: string; region?: string; acl?: "private" | "public" }): Promise<Bucket> => {
      const r = await this.t.request<Bucket>({
        method: "POST",
        path: "/v1/storage/buckets",
        body: opts,
        module: "storage",
      });
      return r.data;
    },
    list: async (): Promise<{ items: Bucket[] }> => {
      const r = await this.t.request<{ items: Bucket[] }>({
        method: "GET",
        path: "/v1/storage/buckets",
        module: "storage",
      });
      return r.data;
    },
  };

  object = {
    put: async (opts: { bucket: string; key: string; body: ArrayBuffer | Uint8Array | string; content_type?: string; idempotency_key?: string }): Promise<ObjectMeta> => {
      const r = await this.t.request<ObjectMeta>({
        method: "PUT",
        path: `/v1/storage/buckets/${encodeURIComponent(opts.bucket)}/objects/${encodeURIComponent(opts.key)}`,
        body: opts,
        module: "storage",
        ...(opts.idempotency_key ? { idempotencyKey: opts.idempotency_key } : {}),
      });
      return r.data;
    },
    get: async (opts: { bucket: string; key: string }): Promise<ObjectMeta> => {
      const r = await this.t.request<ObjectMeta>({
        method: "GET",
        path: `/v1/storage/buckets/${encodeURIComponent(opts.bucket)}/objects/${encodeURIComponent(opts.key)}`,
        module: "storage",
      });
      return r.data;
    },
    delete: async (opts: { bucket: string; key: string }): Promise<{ ok: boolean }> => {
      const r = await this.t.request<{ ok: boolean }>({
        method: "DELETE",
        path: `/v1/storage/buckets/${encodeURIComponent(opts.bucket)}/objects/${encodeURIComponent(opts.key)}`,
        module: "storage",
      });
      return r.data;
    },
    presign: async (opts: { bucket: string; key: string; method: "GET" | "PUT"; expires_seconds?: number }): Promise<PresignedUrl> => {
      const r = await this.t.request<PresignedUrl>({
        method: "POST",
        path: `/v1/storage/buckets/${encodeURIComponent(opts.bucket)}/objects/${encodeURIComponent(opts.key)}/presign`,
        body: opts,
        module: "storage",
      });
      return r.data;
    },
  };

}
