/** Render an invoice PDF from HTML. */
import { InfraiClient } from "@infrai/sdk";

const client = new InfraiClient({ apiKey: process.env["INFRAI_API_KEY"] ?? "" });

const html = `
<!doctype html>
<html><head><style>
  body { font-family: system-ui; padding: 40px; }
  h1 { color: #5b21b6; }
  table { width: 100%; border-collapse: collapse; margin-top: 24px; }
  th, td { padding: 8px 12px; border-bottom: 1px solid #ddd; text-align: left; }
</style></head><body>
  <h1>Invoice #INV-2026-0001</h1>
  <p>Customer: Acme Corp</p>
  <table>
    <tr><th>Item</th><th>Qty</th><th>Price</th></tr>
    <tr><td>API tokens</td><td>1,000,000</td><td>$50.00</td></tr>
    <tr><td>Storage</td><td>10 GB</td><td>$5.00</td></tr>
  </table>
</body></html>
`;

async function main() {
  const r = await client.pdf.generate({ html, format: "A4" });
  console.log("PDF:", r.pdf_url);
  console.log("pages:", r.pages, "bytes:", r.bytes);
}

main().catch((e) => {
  console.error(e.code, e.message);
  process.exit(1);
});
