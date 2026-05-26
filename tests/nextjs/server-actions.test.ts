import { describe, it, expect, beforeEach } from "vitest";
import { createInfraiAction, getServerClient, _resetServerClient } from "../../src/nextjs/index.js";

describe("nextjs/server-actions", () => {
  beforeEach(() => {
    _resetServerClient();
    process.env["INFRAI_API_KEY"] = "ifr_sk_server_test";
  });

  it("getServerClient memoizes a singleton", () => {
    const a = getServerClient();
    const b = getServerClient();
    expect(a).toBe(b);
  });

  it("createInfraiAction passes the singleton as first arg", async () => {
    const action = createInfraiAction(async (client, input: { n: number }) => ({
      hasClient: !!client,
      n2: input.n * 2,
    }));
    const r = await action({ n: 5 });
    expect(r.hasClient).toBe(true);
    expect(r.n2).toBe(10);
  });

  it("throws when env var missing", () => {
    delete process.env["INFRAI_API_KEY"];
    _resetServerClient();
    expect(() => getServerClient()).toThrow(/INFRAI_API_KEY/);
  });
});
