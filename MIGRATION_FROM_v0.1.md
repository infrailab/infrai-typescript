# Migrating from `infrai@0.0.x` (placeholder) → `@infrai/sdk@1.0.0`

The legacy `infrai@0.0.x` package was a name-reservation shim that only exported `VERSION`. The full SDK has been published under the **scoped** name `@infrai/sdk@1.0.0` to make the upgrade explicit.

## 1. Package name

```diff
- "infrai": "^0.0.0"
+ "@infrai/sdk": "^1.0.0"
```

## 2. Imports

```diff
- import { VERSION } from "infrai";
+ import { InfraiClient, SDK_VERSION } from "@infrai/sdk";
```

There is no longer a top-level `VERSION`; use `SDK_VERSION` from `@infrai/sdk`.

## 3. New surface

| Need | API |
|---|---|
| AI chat | `client.ai.chat({ messages })` |
| AI streaming | `client.ai.streamChat({ messages })` (AsyncIterable) |
| Email | `client.email.send(...)` |
| SMS | `client.sms.send(...)` |
| Scheduled jobs | `client.job.cron.create(...)` |
| Storage | `client.storage.object.put(...)` |
| Billing | `client.billing.charge(...)` |
| Webhooks | `client.job.verify.infrai(...)` / `verifyInfraiSignature` |

All write methods auto-attach an `Idempotency-Key` header. Errors throw a typed `InfraiError`.

## 4. React / Next.js

If you bootstrapped against the older `infrai/react` proposal, the new entry is `@infrai/sdk/react`:

```diff
- import { useChat } from "infrai/react";
+ import { useChat } from "@infrai/sdk/react";
```

Next.js helpers move to `@infrai/sdk/nextjs`.

## 5. Idempotency

If you previously generated your own `Idempotency-Key`, you can keep doing so by passing `idempotency_key` to any write method. Otherwise the SDK generates a UUID v4 per call.

## 6. Errors

The error class **changes shape**:

```ts
import { InfraiError } from "@infrai/sdk";

try { ... }
catch (e) {
  if (e instanceof InfraiError) {
    e.code;           // typed: ErrorCode (267 active values; catalog may embed archived codes)
    e.httpStatus;     // number
    e.retryable;      // boolean
    e.requestId;      // string | undefined
    e.module;         // module name (string | undefined)
    e.docsUrl;        // help link
  }
}
```

## 7. Canonical JSON

If you used `JSON.stringify(obj)` to build payloads, the new SDK auto-canonicalizes outgoing bodies (`sort_keys=true`, no whitespace, trailing LF) so HMAC signatures match across languages. No code change required, but be aware your request bodies are now byte-stable.

## 8. Node engine

Bumped from `>=18` → `>=20` to use global `fetch` + Web Crypto without polyfills.

If you still need Node 18, pin `infrai@0.0.x` or wait for the LTS-compat patch release.
