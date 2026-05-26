/**
 * Express / Hono-style webhook receiver that verifies the Infrai HMAC
 * signature before processing the event.
 */
import { verifyInfraiSignature } from "@infrai/sdk/nextjs";

const SECRET = process.env["INFRAI_WEBHOOK_SECRET"] ?? "";

// Generic web handler (works in Cloudflare Workers / Bun / Edge runtime).
export async function handle(req: Request): Promise<Response> {
  const payload = await req.text();
  const signature = req.headers.get("x-infrai-signature") ?? "";

  const ok = await verifyInfraiSignature({ payload, signature, secret: SECRET });
  if (!ok) {
    return new Response("invalid signature", { status: 401 });
  }

  const event = JSON.parse(payload);
  switch (event.type) {
    case "email.delivered":
      console.log("delivered:", event.data.email_id);
      break;
    case "sms.delivered":
      console.log("sms delivered:", event.data.sms_id);
      break;
    case "billing.charge.succeeded":
      console.log("charge:", event.data.charge_id);
      break;
    default:
      console.log("unhandled:", event.type);
  }
  return new Response("ok", { status: 200 });
}
