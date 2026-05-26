import { describe, it, expect } from "vitest";
import { renderHook } from "@testing-library/react";
import { InfraiProvider, useInfrai } from "../../src/react/index.js";
import { InfraiClient } from "../../src/index.js";
import type { ReactNode } from "react";

describe("InfraiProvider", () => {
  it("throws when no client and no options", () => {
    expect(() =>
      renderHook(() => useInfrai(), {
        wrapper: ({ children }: { children: ReactNode }) => <>{children}</>,
      }),
    ).toThrow(/InfraiProvider/);
  });

  it("returns the provided client", () => {
    const client = new InfraiClient({ apiKey: "ifr_sk_test", maxRetries: 0 });
    const { result } = renderHook(() => useInfrai(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <InfraiProvider client={client}>{children}</InfraiProvider>
      ),
    });
    expect(result.current).toBe(client);
  });
});
