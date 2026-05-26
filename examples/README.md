# @infrai/sdk — examples

| File | What it shows |
|---|---|
| `basic-chat.ts` | Single-shot `client.ai.chat({ messages })` |
| `upload-image.ts` | `client.storage.object.put` + presign |
| `stream-chat-react.tsx` | `useStreamingChat` SSE hook |
| `webhook-handler.ts` | `verifyInfraiSignature` for Edge/Workers |
| `byok-setup.ts` | Register / test BYOK vendor key |
| `topup.ts` | `client.account.topup` |
| `sms-otp.ts` | `client.sms.send` + poll status |
| `pdf-generate.ts` | `client.pdf.generate` from HTML |
| `captcha-flow.ts` | `client.captcha.verify` |
| `nextjs-app/` | Full Next.js App Router demo (route handler + server action + webhook middleware) |

Run any node example:

```bash
export INFRAI_API_KEY=ifr_sk_...
npx tsx examples/basic-chat.ts
```
