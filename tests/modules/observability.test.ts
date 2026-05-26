import { describe, it, expect } from "vitest";
import { makeClient } from "../_mock.js";

describe("observability", () => {
  it("track POSTs event payload", async () => {
    const { client, calls } = makeClient([{ status: 202, json: { ok: true } }]);
    await client.observability.track({ event: "user.signup", user_id: "u1" });
    expect(calls[0]?.url).toContain("/v1/observability/events");
    const body = JSON.parse(calls[0]?.body ?? "{}");
    expect(body.event).toBe("user.signup");
  });

  it("metric accepts a single point", async () => {
    const { client, calls } = makeClient([{ status: 202, json: { ok: true } }]);
    await client.observability.metric({ name: "rps", value: 42, unit: "req/s" });
    const body = JSON.parse(calls[0]?.body ?? "{}");
    expect(body.points.length).toBe(1);
    expect(body.points[0].name).toBe("rps");
  });

  it("metric accepts a list", async () => {
    const { client, calls } = makeClient([{ status: 202, json: { ok: true } }]);
    await client.observability.metric([
      { name: "a", value: 1 },
      { name: "b", value: 2 },
    ]);
    const body = JSON.parse(calls[0]?.body ?? "{}");
    expect(body.points.length).toBe(2);
  });
});
