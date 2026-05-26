/**
 * React + Vite / Next.js client component that streams a chat completion
 * via SSE.
 *
 *   <InfraiProvider options={{ apiKey: process.env.NEXT_PUBLIC_INFRAI_PK }}>
 *     <StreamingChat />
 *   </InfraiProvider>
 */
import { InfraiProvider, useStreamingChat } from "@infrai/sdk/react";

export function StreamingChat() {
  const { messages, input, setInput, send, cancel, isStreaming, partial } =
    useStreamingChat({ quality: "high" });

  return (
    <div>
      <ul>
        {messages.map((m, i) => (
          <li key={i}>
            <strong>{m.role}:</strong> {m.content}
          </li>
        ))}
        {isStreaming && partial && (
          <li>
            <strong>assistant (streaming):</strong> {partial}
          </li>
        )}
      </ul>
      <input
        value={input}
        onChange={(e) => setInput(e.target.value)}
        placeholder="ask something..."
      />
      <button onClick={() => send()} disabled={isStreaming || !input}>
        send
      </button>
      {isStreaming && <button onClick={cancel}>cancel</button>}
    </div>
  );
}

export function App() {
  return (
    <InfraiProvider options={{ apiKey: import.meta.env.VITE_INFRAI_KEY ?? "" }}>
      <StreamingChat />
    </InfraiProvider>
  );
}
