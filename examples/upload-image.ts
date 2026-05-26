/**
 * Storage upload (single-shot + multipart).
 *   INFRAI_API_KEY=ifr_sk_... npx tsx examples/upload-image.ts ./photo.jpg
 */
import { InfraiClient } from "@infrai/sdk";
import { readFile } from "node:fs/promises";
import { basename } from "node:path";

const client = new InfraiClient({ apiKey: process.env["INFRAI_API_KEY"] ?? "" });

async function main() {
  const file = process.argv[2];
  if (!file) {
    console.error("usage: upload-image.ts <path>");
    process.exit(2);
  }
  const bytes = await readFile(file);
  const key = `uploads/${Date.now()}-${basename(file)}`;

  await client.storage.bucket.create({ bucket: "demo", acl: "private" }).catch(() => {});

  const meta = await client.storage.object.put({
    bucket: "demo",
    key,
    body: bytes,
    content_type: "image/jpeg",
  });
  console.log("uploaded:", meta.key, meta.size, "bytes");

  const presigned = await client.storage.object.presign({
    bucket: "demo",
    key: meta.key,
    method: "GET",
    expires_seconds: 600,
  });
  console.log("download URL:", presigned.url);
}

main().catch((err) => {
  console.error(err.code, err.message);
  process.exit(1);
});
