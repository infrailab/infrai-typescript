/** Verify a captcha token submitted by the client. */
import { InfraiClient } from "@infrai/sdk";

const client = new InfraiClient({ apiKey: process.env["INFRAI_API_KEY"] ?? "" });

async function verify(token: string, remoteIp: string) {
  const r = await client.captcha.verify({
    token,
    vendor: "turnstile",
    remote_ip: remoteIp,
    expected_action: "login",
    min_score: 0.5,
  });
  if (!r.valid) {
    console.error("captcha rejected:", r);
    return false;
  }
  console.log("captcha ok", { score: r.score, hostname: r.hostname });
  return true;
}

verify(process.argv[2] ?? "", process.argv[3] ?? "127.0.0.1")
  .then((ok) => process.exit(ok ? 0 : 1))
  .catch((e) => {
    console.error(e.code, e.message);
    process.exit(1);
  });
