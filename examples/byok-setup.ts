/**
 * BYOK — register your own OpenAI / Anthropic / SMS-vendor key with
 * Infrai so the kernel dispatches calls through it instead of the
 * shared pool.
 *
 *   INFRAI_API_KEY=ifr_sk_... \
 *   OPENAI_API_KEY=sk-... \
 *   npx tsx examples/byok-setup.ts
 */
import { InfraiClient } from "@infrai/sdk";

const client = new InfraiClient({ apiKey: process.env["INFRAI_API_KEY"] ?? "" });

async function main() {
  const openaiKey = process.env["OPENAI_API_KEY"];
  if (!openaiKey) {
    console.error("set OPENAI_API_KEY first");
    process.exit(2);
  }

  const reg = await client.byok.register({
    provider: "openai",
    alias: "team-main",
    credentials: { api_key: openaiKey },
  });
  console.log("registered:", reg.byok_id, reg.state);

  const tested = await client.byok.test(reg.byok_id);
  console.log("test:", tested);

  const list = await client.byok.list();
  console.log("active BYOK keys:", list.items.length);
}

main().catch((e) => {
  console.error(e.code, e.message);
  process.exit(1);
});
