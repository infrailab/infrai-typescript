/**
 * Next.js / Edge middleware: verify Infrai webhook HMAC signature.
 *
 *   // middleware.ts
 *   import { verifyInfraiSignature } from "@infrai/sdk/nextjs";
 *   export async function middleware(req: NextRequest) {
 *     const text = await req.text();
 *     const sig = req.headers.get("x-infrai-signature") ?? "";
 *     const ok = await verifyInfraiSignature({ payload: text, signature: sig, secret: process.env.INFRAI_WEBHOOK_SECRET! });
 *     if (!ok) return new Response("invalid", { status: 401 });
 *     return NextResponse.next();
 *   }
 */
import { hmacSha256, constantTimeEquals } from "../modules/scheduling.js";

export async function verifyInfraiSignature(opts: {
  payload: string;
  signature: string;
  secret: string;
  toleranceSec?: number;
}): Promise<boolean> {
  const expected = await hmacSha256(opts.secret, opts.payload);
  const provided = opts.signature.replace(/^sha256=/, "");
  return constantTimeEquals(expected, provided);
}
