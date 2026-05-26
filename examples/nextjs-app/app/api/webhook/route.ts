/** Verify an Infrai HMAC webhook and route by event.type. */
import { verifyInfraiSignature } from "@infrai/sdk/nextjs";

export async function POST(req: Request) {
  const payload = await req.text();
  const sig = req.headers.get("x-infrai-signature") ?? "";
  const secret = process.env["INFRAI_WEBHOOK_SECRET"];
  if (!secret) return new Response("missing secret", { status: 500 });

  if (!(await verifyInfraiSignature({ payload, signature: sig, secret }))) {
    return new Response("invalid signature", { status: 401 });
  }
  const event = JSON.parse(payload);
  console.log("webhook event:", event.type, event.data?.id);
  return Response.json({ ok: true });
}
