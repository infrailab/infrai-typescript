# Changelog

## [Unreleased] — 2026-05-24 (R9 archival)

### Removed
- `deploy` / `db` / `auth` namespaces — archived to `archive/phase3-candidates/`
  as **Phase 3 candidates**. GA surface = 14 business modules.

### Changed
- Active SSOT counts: **267** error codes / **98** enums (previously advertised as
  273 / 110). Per the "errors never deleted" axiom the generated catalog may embed
  archived code strings; the active registry count is 267.

> Note: the `1.0.0-rc.1` entry below is a point-in-time snapshot (2026-05-23) kept
> verbatim for audit. The counts/modules above supersede it.

## 1.0.0-rc.1 — 2026-05-23 (P2-W7 TS SDK ship)

Initial complete SDK release, replacing the `infrai@0.0.x` placeholder.

### Added
- `InfraiClient` covering the Phase 2 GA launch surface + BYOK helpers
  - `ai` (chat / streamChat / embed / vision / image / tts / asr / liveToken)
  - `email` (send / get / list / update / cancel / verifyDomain)
  - `job` (cron CRUD + run.list + verify.{stripe,github,slack,twilio,infrai})
  - `observability` (track / span / metric / captureError)
  - `publicUrl` (create / claim / get / delete)
  - `account` (get / balance / tier.upgrade / topup / payout)
  - `sms` (send / status / list)
  - `captcha` (verify / widget)
  - `pdf` (generate / merge / split / ocr / watermark)
  - `image` (compress / resize / convert / watermark / rotate / removebg / metadata)
  - `realtime` (token / channel / publish / subscribe via SSE)
  - `storage` (bucket / object / multipart / lifecycle / cors)
  - `video` (generate / status / cancel)
  - `billing` (charge / refund / payout / dispute / paymentMethod)
  - `deploy` (project / version)
  - `db` (project / branch / snapshot)
  - `auth` (user / session / consent)
  - `analytics` (track / identify / funnel / cohort)
  - `byok` (register / list / test / disable / revoke)
- `@infrai/sdk/react` — `<InfraiProvider/>`, `useChat`, `useStreamingChat`, `useUsage`, `useUpload`, `useApiKeys`
- `@infrai/sdk/nextjs` — `createInfraiAction`, `createInfraiRoute`, `verifyInfraiSignature`, `getServerClient`
- Canonical JSON serializer + SHA-256 hash (byte-exact with Python)
- 110 string-union enums + 273 typed error codes generated from SSOT
- Automatic `Idempotency-Key` on every write request
- Exponential backoff retry honoring `RETRY_POLICY_DEFAULT`

### Engine
- Node ≥ 20.0
- Bun / Deno / Cloudflare Workers / Vercel Edge supported
- Zero runtime dependencies; `react` and `next` are optional peers

## 0.0.0 — 2026-04-XX
- Placeholder release reserving the `infrai` npm name (no surface).
