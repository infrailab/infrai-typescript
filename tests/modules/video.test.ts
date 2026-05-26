import { describe, it, expect } from "vitest";
import { makeClient } from "../_mock.js";

describe("video", () => {
  it("generate creates job", async () => {
    const { client, calls } = makeClient([{ status: 202, json: { job_id: "vj_1", state: "queued" } }]);
    const j = await client.video.generate({ prompt: "a cat surfing" });
    expect(j.state).toBe("queued");
    expect(calls[0]?.url).toContain("/v1/video/generate");
  });

  it("status fetches job", async () => {
    const { client } = makeClient([{ status: 200, json: { job_id: "vj_1", state: "succeeded", video_url: "x.mp4" } }]);
    const j = await client.video.status("vj_1");
    expect(j.state).toBe("succeeded");
  });

  it("cancel posts to cancel route", async () => {
    const { client, calls } = makeClient([{ status: 200, json: { ok: true } }]);
    await client.video.cancel("vj_1");
    expect(calls[0]?.url).toContain("/cancel");
  });

  it("VIDEO_PROMPT_REJECTED mapped", async () => {
    const { client } = makeClient([{ status: 400, json: { error: { code: "VIDEO_PROMPT_REJECTED", message: "" } } }]);
    await expect(client.video.generate({ prompt: "nope" })).rejects.toMatchObject({ code: "VIDEO_PROMPT_REJECTED" });
  });
});
