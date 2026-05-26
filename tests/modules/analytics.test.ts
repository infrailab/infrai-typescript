import { describe, it, expect } from "vitest";
import { makeClient } from "../_mock.js";

describe("analytics", () => {
  it("track wraps single event into list", async () => {
    const { client, calls } = makeClient([{ status: 200, json: { ok: true, accepted: 1 } }]);
    await client.analytics.track({ event: "view", distinct_id: "u_1" });
    const body = JSON.parse(calls[0]?.body ?? "{}");
    expect(body.events.length).toBe(1);
  });

  it("track accepts list", async () => {
    const { client, calls } = makeClient([{ status: 200, json: { ok: true, accepted: 2 } }]);
    await client.analytics.track([
      { event: "view", distinct_id: "u_1" },
      { event: "click", distinct_id: "u_1" },
    ]);
    const body = JSON.parse(calls[0]?.body ?? "{}");
    expect(body.events.length).toBe(2);
  });

  it("funnel returns step list", async () => {
    const { client } = makeClient([{ status: 200, json: { steps: [{ event: "view", count: 100, conversion_pct: 100 }] } }]);
    const r = await client.analytics.funnel({ steps: ["view"], from: "2026-01-01", to: "2026-01-31" });
    expect(r.steps.length).toBe(1);
  });

  it("ANALYTICS_EVENT_NAME_INVALID mapped", async () => {
    const { client } = makeClient([{ status: 400, json: { error: { code: "ANALYTICS_EVENT_NAME_INVALID", message: "" } } }]);
    await expect(client.analytics.track({ event: "", distinct_id: "x" })).rejects.toMatchObject({ code: "ANALYTICS_EVENT_NAME_INVALID" });
  });
});
