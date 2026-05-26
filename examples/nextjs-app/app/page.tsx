/** A trivial server-rendered page that calls the chatAction. */
import { chatAction } from "./actions/chat.js";

export default async function Page() {
  const r = await chatAction({ prompt: "name a TypeScript SDK best practice in one line" });
  return (
    <main style={{ fontFamily: "system-ui", padding: 24 }}>
      <h1>Infrai Next.js demo</h1>
      <p>{r.content}</p>
      <small>tokens: {r.usage.total_tokens}</small>
    </main>
  );
}
