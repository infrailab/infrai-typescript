import { describe, it, expect } from "vitest";
import { makeClient } from "../_mock.js";

describe("pdf", () => {
  it("generate POSTs and returns url", async () => {
    const { client } = makeClient([{ status: 200, json: { pdf_url: "https://x.pdf", bytes: 1234, pages: 2 } }]);
    const r = await client.pdf.generate({ html: "<h1>hi</h1>" });
    expect(r.pdf_url).toBe("https://x.pdf");
  });

  it("merge accepts urls list", async () => {
    const { client, calls } = makeClient([{ status: 200, json: { pdf_url: "x", bytes: 1, pages: 1 } }]);
    await client.pdf.merge({ urls: ["a", "b"] });
    const body = JSON.parse(calls[0]?.body ?? "{}");
    expect(body.urls).toEqual(["a", "b"]);
  });

  it("ocr returns text", async () => {
    const { client } = makeClient([{ status: 200, json: { text: "hello", pages: [{ text: "hello" }] } }]);
    const r = await client.pdf.ocr({ url: "x.pdf", language: "eng" });
    expect(r.text).toBe("hello");
  });

  it("PDF_INPUT_TOO_LARGE mapped", async () => {
    const { client } = makeClient([{ status: 413, json: { error: { code: "PDF_INPUT_TOO_LARGE", message: "" } } }]);
    await expect(client.pdf.generate({ html: "<h1/>" })).rejects.toMatchObject({ code: "PDF_INPUT_TOO_LARGE" });
  });
});
