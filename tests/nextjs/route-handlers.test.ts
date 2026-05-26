import { describe, it, expect, beforeEach } from "vitest";
import { createInfraiRoute, _resetServerClient } from "../../src/nextjs/index.js";
import { InfraiError } from "../../src/index.js";

describe("nextjs/route-handlers", () => {
  beforeEach(() => {
    _resetServerClient();
    process.env["INFRAI_API_KEY"] = "ifr_sk_test";
  });

  it("invokes handler with Request + client", async () => {
    const handler = createInfraiRoute(async (req, client) => {
      return Response.json({ url: req.url, hasClient: !!client });
    });
    const res = await handler(new Request("https://x.com/api"));
    const body = await res.json();
    expect(body.hasClient).toBe(true);
    expect(body.url).toBe("https://x.com/api");
  });

  it("maps InfraiError to status code", async () => {
    const handler = createInfraiRoute(async () => {
      throw new InfraiError({ code: "RATE_LIMIT_USER" });
    });
    const res = await handler(new Request("https://x.com/api"));
    expect(res.status).toBe(429);
    const body = await res.json();
    expect(body.error.code).toBe("RATE_LIMIT_USER");
  });

  it("maps unknown error to 500", async () => {
    const handler = createInfraiRoute(async () => {
      throw new Error("boom");
    });
    const res = await handler(new Request("https://x.com/api"));
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error.code).toBe("INTERNAL_ERROR");
  });
});
