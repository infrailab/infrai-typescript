/** Topup the project wallet by $25. */
import { InfraiClient } from "@infrai/sdk";

const client = new InfraiClient({ apiKey: process.env["INFRAI_API_KEY"] ?? "" });

async function main() {
  const before = await client.account.balance();
  console.log("balance before:", before.balance_usd, before.currency);

  const t = await client.account.topup({
    amount_usd: 25.0,
    return_url: "https://app.example.com/billing/return",
  });
  console.log("topup state:", t.state);
  if (t.next_action_url) {
    console.log("complete payment at:", t.next_action_url);
  }
}

main().catch((e) => {
  console.error(e.code, e.message);
  process.exit(1);
});
