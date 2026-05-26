/** React hook for non-streaming ai.chat. */
import { useCallback, useState } from "react";
import { useInfrai } from "./InfraiProvider.js";
import type { ChatMessage, ChatOptions, ChatResult } from "../modules/ai-runtime.js";
import { InfraiError } from "../errors/index.js";
import { toInfraiError } from "./_util.js";

export interface UseChatOptions extends Omit<ChatOptions, "messages" | "stream"> {
  initialMessages?: ChatMessage[];
  onError?: (err: InfraiError) => void;
}

export function useChat(opts: UseChatOptions = {}) {
  const client = useInfrai();
  const [messages, setMessages] = useState<ChatMessage[]>(opts.initialMessages ?? []);
  const [input, setInput] = useState("");
  const [isLoading, setLoading] = useState(false);
  const [error, setError] = useState<InfraiError | null>(null);
  const [last, setLast] = useState<ChatResult | null>(null);

  const send = useCallback(
    async (text?: string) => {
      const content = text ?? input;
      if (!content) return;
      const nextMessages: ChatMessage[] = [
        ...messages,
        { role: "user", content },
      ];
      setMessages(nextMessages);
      setInput("");
      setLoading(true);
      setError(null);
      try {
        const { initialMessages: _im, onError: _oe, ...rest } = opts as Record<string, unknown> & { initialMessages?: unknown; onError?: unknown };
        const r = await client.ai.chat({ ...(rest as unknown as ChatOptions), messages: nextMessages });
        setLast(r);
        setMessages((m) => [...m, { role: "assistant", content: r.content }]);
        return r;
      } catch (e) {
        const err = toInfraiError(e);
        setError(err);
        opts.onError?.(err);
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [client, input, messages, opts],
  );

  const reset = useCallback(() => {
    setMessages(opts.initialMessages ?? []);
    setInput("");
    setError(null);
    setLast(null);
  }, [opts.initialMessages]);

  return { messages, input, setInput, send, isLoading, error, metadata: last?.metadata, reset };
}
