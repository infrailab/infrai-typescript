/** Send an OTP SMS and poll for delivery status. */
import { InfraiClient } from "@infrai/sdk";

const client = new InfraiClient({ apiKey: process.env["INFRAI_API_KEY"] ?? "" });

async function main() {
  const phone = process.argv[2];
  if (!phone) {
    console.error("usage: sms-otp.ts <phone>");
    process.exit(2);
  }
  const code = Math.floor(100000 + Math.random() * 900000).toString();
  const sms = await client.sms.send({
    to: phone,
    body: `Your verification code is ${code}. Valid 10 minutes.`,
  });
  console.log("sent:", sms.sms_id);

  for (let i = 0; i < 6; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    const status = await client.sms.status(sms.sms_id);
    console.log("status:", status.state);
    if (status.state === "delivered" || status.state === "failed") break;
  }
}

main().catch((e) => {
  console.error(e.code, e.message);
  process.exit(1);
});
