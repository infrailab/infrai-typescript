import { describe, it, expect } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { InfraiProvider, useUsage } from "../../src/react/index.js";
import { makeMockFetch } from "../_mock.js";
import type { ReactNode } from "react";

function wrap(fetchImpl: typeof fetch) {
  return ({ children }: { children: ReactNode }) => (
    <InfraiProvider options={{ apiKey: "ifr_sk_test", fetchImpl, maxRetries: 0 }}>{children}</InfraiProvider>
  );
}

describe("useUsage", () => {
  it("fetches balance on mount", async () => {
    const m = makeMockFetch([{ status: 200, json: { balance_usd: 5.5, currency: "USD" } }]);
    const { result } = renderHook(() => useUsage(), { wrapper: wrap(m.fetch) });
    await waitFor(() => expect(result.current.snapshot).not.toBeNull());
    expect(result.current.snapshot?.balance_usd).toBe(5.5);
  });

  it("surfaces error on http failure", async () => {
    const m = makeMockFetch([{ status: 500, json: { error: { code: "INTERNAL_ERROR", message: "boom" } } }]);
    const { result } = renderHook(() => useUsage(), { wrapper: wrap(m.fetch) });
    await waitFor(() => expect(result.current.error).not.toBeNull());
    expect(result.current.error?.code).toBe("INTERNAL_ERROR");
  });
});
