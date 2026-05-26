import { describe, it, expect } from "vitest";
import { makeClient } from "../_mock.js";

describe("storage", () => {
  it("bucket.create POSTs", async () => {
    const { client, calls } = makeClient([{ status: 200, json: { bucket: "b", vendor: "aws", region: "us-east-1", created_at: "" } }]);
    await client.storage.bucket.create({ bucket: "b" });
    expect(calls[0]?.url).toContain("/v1/storage/buckets");
  });

  it("object.put includes Idempotency-Key", async () => {
    const { client, calls } = makeClient([{ status: 200, json: { key: "k", bucket: "b", size: 1, etag: "e", updated_at: "" } }]);
    await client.storage.object.put({ bucket: "b", key: "k", body: "x" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers["idempotency-key"]).toBeDefined();
  });

  it("STORAGE_BUCKET_NOT_FOUND mapped", async () => {
    const { client } = makeClient([{ status: 404, json: { error: { code: "STORAGE_BUCKET_NOT_FOUND", message: "" } } }]);
    await expect(client.storage.object.get({ bucket: "nope", key: "k" })).rejects.toMatchObject({ code: "STORAGE_BUCKET_NOT_FOUND" });
  });
});
