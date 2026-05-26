# @infrai/sdk

TypeScript SDK for [Infrai](https://infrailab.com) — one key, one wallet, one bill for the **Phase 2 GA launch surface**.

Official external count: **14 business modules**, counted by business capability rather than every helper namespace or MCP tool. The SDK exposes grouped namespaces such as `ai`, `email`, `sms`, `job`, `observability`, `publicUrl`, `captcha`, `pdf`, `image`, `realtime`, `storage`, `billing`, `analytics`, `account`, and `byok`.

## Highlights

- **Zero runtime dependencies** — only `fetch` and Web Crypto
- **ESM + CJS dual export**
- **Edge-ready** — Node 20+, Bun, Deno, Cloudflare Workers, Vercel Edge
- **Strict types** for every module / option / response
- **Automatic `Idempotency-Key`** on every write
- **Canonical JSON** byte-exact with the Python reference (`sort_keys=True`, `separators=(",", ":"))`
- **Server-Sent Events** streaming for `ai.chat`
- **React hooks** + **Next.js App Router** helpers under `@infrai/sdk/react` and `@infrai/sdk/nextjs`
- **267 typed error codes** sourced from `infrai-spec/errors/registry.yaml` (the generated catalog may embed archived code strings per the "errors never deleted" axiom; active SSOT = 267)
- **98 string-union enums** sourced from `infrai-spec/enums/*.yaml`

## Install

```bash
npm install @infrai/sdk
# or: pnpm add @infrai/sdk / yarn add @infrai/sdk / bun add @infrai/sdk
```

Optional peer dep for the React entry:

```bash
npm install react
```

## Quick start

```ts
import { InfraiClient } from "@infrai/sdk";

const client = new InfraiClient({ apiKey: process.env.INFRAI_API_KEY! });

const r = await client.ai.chat({ messages: "Say hi in 5 words." });
console.log(r.content);

await client.email.send({ to: "alice@example.com", subject: "Hi", text: "Welcome!" });

for await (const chunk of client.ai.streamChat({ messages: "Tell me a story.", quality: "high" })) {
  process.stdout.write(chunk.delta?.content ?? "");
}
```

## React

```tsx
import { InfraiProvider, useChat } from "@infrai/sdk/react";

function App() {
  return (
    <InfraiProvider options={{ apiKey: "ifr_pk_proj_..." /* publishable, BFF only */ }}>
      <Chat />
    </InfraiProvider>
  );
}

function Chat() {
  const { messages, input, setInput, send, isLoading } = useChat();
  return (
    <>
      {messages.map((m, i) => <p key={i}><b>{m.role}</b>: {m.content}</p>)}
      <input value={input} onChange={(e) => setInput(e.target.value)} />
      <button onClick={() => send()} disabled={isLoading}>send</button>
    </>
  );
}
```

## Next.js App Router

```ts
// app/api/chat/route.ts
import { createInfraiRoute } from "@infrai/sdk/nextjs";
export const POST = createInfraiRoute(async (req, client) => {
  const { prompt } = await req.json();
  return Response.json(await client.ai.chat({ messages: prompt }));
});

// app/actions/chat.ts
"use server";
import { createInfraiAction } from "@infrai/sdk/nextjs";
export const chat = createInfraiAction(async (client, { prompt }: { prompt: string }) =>
  client.ai.chat({ messages: prompt }),
);
```

A full demo lives in `examples/nextjs-app/`.

## Error handling

Every failure is an `InfraiError` with a typed `.code` from the SSOT registry:

```ts
import { InfraiError, isRetryableCode } from "@infrai/sdk";

try {
  await client.email.send({ to: "alice", subject: "x" });
} catch (e) {
  if (e instanceof InfraiError) {
    console.error(e.code, e.message, e.httpStatus, e.requestId);
    if (e.retryable && isRetryableCode(e.code)) {
      // exponential backoff is handled automatically by transport
    }
  }
}
```

## Canonical JSON

```ts
import { canonicalSerialize, canonicalHash } from "@infrai/sdk";
const bytes = canonicalSerialize({ b: 1, a: 2 }); // {"a":2,"b":1}\n
const hash = await canonicalHash({ a: 1 });        // 64-char hex sha256
```

Byte-equal to the Python reference (`json.dumps(obj, sort_keys=True, separators=(",", ":"), ensure_ascii=False) + "\n"`).

## Runtime matrix

| Runtime | Status |
|---|---|
| Node ≥ 20 | canonical |
| Bun ≥ 1.0 | works |
| Deno ≥ 1.40 | `import { InfraiClient } from "npm:@infrai/sdk"` |
| Cloudflare Workers | works (use Hono / Next.js Edge) |
| Vercel Edge | works |
| Modern browser | BFF only — never expose `ifr_sk_*` |

## Versioning

This SDK targets `Infrai_SDK_API.md` **v5.3**. See `CHANGELOG.md` for history and `MIGRATION_FROM_v0.1.md` if you used the legacy `infrai` placeholder package.

## License

MIT
