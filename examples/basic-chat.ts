/**
 * Minimal example — single-shot chat completion.
 *   INFRAI_API_KEY=ifr_sk_... npx tsx examples/basic-chat.ts
 */
import { InfraiClient } from "@infrai/sdk";

const client = new InfraiClient({
  apiKey: process.env["INFRAI_API_KEY"] ?? "",
});

async function main() {
  const r = await client.ai.chat({
    messages: "Write a haiku about TypeScript.",
    quality: "high",
  });
  console.log(r.content);
  console.log("usage:", r.usage);
}

main().catch((err) => {
  console.error("infrai error:", err.code, err.message);
  process.exit(1);
});
