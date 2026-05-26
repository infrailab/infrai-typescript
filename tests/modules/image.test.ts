import { describe, it, expect } from "vitest";
import { makeClient } from "../_mock.js";

describe("image-process", () => {
  it("process POSTs to /v1/image/process", async () => {
    const { client, calls } = makeClient([{ status: 200, json: { image_url: "x", mime: "image/jpeg", bytes: 100 } }]);
    await client.image.process({ input: { url: "x.jpg" }, ops: [{ op: "resize", width: 800 }] });
    expect(calls[0]?.url).toContain("/v1/image/process");
  });

  it("metadata returns dims", async () => {
    const { client } = makeClient([{ status: 200, json: { width: 1024, height: 768, mime: "image/png" } }]);
    const r = await client.image.metadata({ input: { url: "x.png" } });
    expect(r.width).toBe(1024);
    expect(r.height).toBe(768);
  });

  it("IMAGE_INPUT_INVALID mapped", async () => {
    const { client } = makeClient([{ status: 400, json: { error: { code: "IMAGE_INPUT_INVALID", message: "" } } }]);
    await expect(client.image.process({ input: { url: "junk" } })).rejects.toMatchObject({ code: "IMAGE_INPUT_INVALID" });
  });
});
