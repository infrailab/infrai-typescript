import { describe, it, expect } from "vitest";
import { makeClient } from "../_mock.js";
import { InfraiError } from "../../src/index.js";

describe("ai.chat", () => {
  it("POSTs to /v1/ai/chat and returns parsed result", async () => {
    const { client, calls } = makeClient([
      {
        status: 200,
        json: { content: "hi", finish_reason: "stop", usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 }, metadata: {} },
      },
    ]);
    const r = await client.ai.chat({ messages: "hi" });
    expect(r.content).toBe("hi");
    expect(calls[0]?.url).toContain("/v1/ai/chat");
    expect(calls[0]?.method).toBe("POST");
  });

  it("normalizes string `messages` into [{role:user,content}]", async () => {
    const { client, calls } = makeClient([{ status: 200, json: { content: "ok", finish_reason: "stop", usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 }, metadata: {} } }]);
    await client.ai.chat({ messages: "hello world" });
    const body = JSON.parse(calls[0]?.body ?? "{}");
    expect(body.messages).toEqual([{ role: "user", content: "hello world" }]);
  });

  it("auto-generates Idempotency-Key for write", async () => {
    const { client, calls } = makeClient([{ status: 200, json: { content: "ok", finish_reason: "stop", usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 }, metadata: {} } }]);
    await client.ai.chat({ messages: "ok" });
    expect(calls[0]?.headers["idempotency-key"]).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("honors caller-provided idempotency_key", async () => {
    const { client, calls } = makeClient([{ status: 200, json: { content: "ok", finish_reason: "stop", usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 }, metadata: {} } }]);
    await client.ai.chat({ messages: "ok", idempotency_key: "my-key-1" });
    expect(calls[0]?.headers["idempotency-key"]).toBe("my-key-1");
  });

  it("maps HTTP 429 → InfraiError(retryable)", async () => {
    const { client } = makeClient([{ status: 429, json: { error: { code: "RATE_LIMIT_USER", message: "slow down" } } }]);
    await expect(client.ai.chat({ messages: "x" })).rejects.toMatchObject({
      code: "RATE_LIMIT_USER",
      retryable: true,
    });
  });

  it("maps 400 INVALID_ARGUMENT → non-retryable error", async () => {
    const { client } = makeClient([{ status: 400, json: { error: { code: "INVALID_ARGUMENT", message: "bad" } } }]);
    let err: unknown;
    try { await client.ai.chat({ messages: "" }); } catch (e) { err = e; }
    expect(err).toBeInstanceOf(InfraiError);
    expect((err as InfraiError).code).toBe("INVALID_ARGUMENT");
    expect((err as InfraiError).retryable).toBe(false);
  });

  it("stream:true via .chat() throws (must use streamChat)", async () => {
    const { client } = makeClient([]);
    await expect(client.ai.chat({ messages: "x", stream: true })).rejects.toMatchObject({ code: "INVALID_ARGUMENT" });
  });

  it("embed POSTs to /v1/ai/embed", async () => {
    const { client, calls } = makeClient([{ status: 200, json: { embeddings: [[0.1, 0.2]], model: "text-embedding-3", usage: { prompt_tokens: 1, total_tokens: 1 }, metadata: {} } }]);
    await client.ai.embed({ input: "hi" });
    expect(calls[0]?.url).toContain("/v1/ai/embed");
  });
});
