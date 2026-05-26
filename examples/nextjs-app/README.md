# Infrai Next.js App Router demo

Demonstrates three integration surfaces:

| Path | Helper |
|---|---|
| `app/api/chat/route.ts` | `createInfraiRoute()` |
| `app/api/webhook/route.ts` | `verifyInfraiSignature()` |
| `app/actions/chat.ts` | `createInfraiAction()` |

Set environment:

```bash
export INFRAI_API_KEY=ifr_sk_...
export INFRAI_WEBHOOK_SECRET=whsec_...
npm run dev
```

Visit http://localhost:3000 to see a single server-rendered chat completion.
