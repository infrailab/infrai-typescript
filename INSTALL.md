# Install — @infrai/sdk

## npm / pnpm / yarn / bun

```bash
npm install @infrai/sdk
pnpm add @infrai/sdk
yarn add @infrai/sdk
bun add @infrai/sdk
```

## Deno

```ts
import { InfraiClient } from "npm:@infrai/sdk";
```

## Cloudflare Workers / Vercel Edge

The SDK is fetch-only and has zero dependencies, so it runs unchanged on Edge runtimes. Bind your API key as an environment variable:

```ts
// wrangler.toml
[vars]
INFRAI_API_KEY = "ifr_sk_..."

// worker.ts
import { InfraiClient } from "@infrai/sdk";
export default {
  async fetch(req: Request, env: Env) {
    const client = new InfraiClient({ apiKey: env.INFRAI_API_KEY });
    return Response.json(await client.account.balance());
  },
};
```

## Subpath imports

| Import | Purpose |
|---|---|
| `@infrai/sdk` | Core `InfraiClient` + Phase 2 launch-aligned namespaces |
| `@infrai/sdk/react` | React hooks + `<InfraiProvider/>` |
| `@infrai/sdk/nextjs` | App Router helpers (server action, route handler, signature verify) |

## Peer dependencies

| Pkg | Required by | Min version |
|---|---|---|
| `react` | `@infrai/sdk/react` | 18.0.0 |
| `next` | `@infrai/sdk/nextjs` (App Router) | 14.0.0 |

Both are **optional peer deps**; install only what you import.

## Environment

| Var | Purpose |
|---|---|
| `INFRAI_API_KEY` | Default key for `getServerClient()` in the Next.js helper |
| `INFRAI_WEBHOOK_SECRET` | Signing secret for `verifyInfraiSignature()` |

## Engine

- Node ≥ 20.0 (uses Web Crypto + global fetch)
- TypeScript ≥ 5.0 if you consume types
