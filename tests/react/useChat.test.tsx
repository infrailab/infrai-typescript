import { describe, it, expect } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { InfraiProvider, useChat } from "../../src/react/index.js";
import { makeMockFetch } from "../_mock.js";
import type { ReactNode } from "react";

function wrapper(fetchImpl: typeof fetch) {
  return ({ children }: { children: ReactNode }) => (
    <InfraiProvider options={{ apiKey: "ifr_sk_test", fetchImpl, maxRetries: 0 }}>
      {children}
    </InfraiProvider>
  );
}

describe("useChat", () => {
  it("starts with empty messages", () => {
    const m = makeMockFetch();
    const { result } = renderHook(() => useChat(), { wrapper: wrapper(m.fetch) });
    expect(result.current.messages).toEqual([]);
    expect(result.current.isLoading).toBe(false);
  });

  it("send appends user + assistant messages", async () => {
    const m = makeMockFetch([
      { status: 200, json: { content: "world", finish_reason: "stop", usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 }, metadata: {} } },
    ]);
    const { result } = renderHook(() => useChat(), { wrapper: wrapper(m.fetch) });
    await act(async () => { await result.current.send("hello"); });
    expect(result.current.messages.length).toBe(2);
    expect(result.current.messages[0]?.role).toBe("user");
    expect(result.current.messages[1]?.role).toBe("assistant");
    expect(result.current.messages[1]?.content).toBe("world");
  });

  it("captures InfraiError onError", async () => {
    const m = makeMockFetch([{ status: 400, json: { error: { code: "INVALID_ARGUMENT", message: "bad" } } }]);
    let captured: unknown = null;
    const { result } = renderHook(
      () => useChat({ onError: (e) => (captured = e) }),
      { wrapper: wrapper(m.fetch) },
    );
    await act(async () => {
      try { await result.current.send("x"); } catch { /* swallow */ }
    });
    expect((captured as { code?: string } | null)?.code).toBe("INVALID_ARGUMENT");
  });
});
