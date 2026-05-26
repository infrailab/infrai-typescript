/** React hook for SSE-streaming ai.chat. */
import { useCallback, useRef, useState } from "react";
import { useInfrai } from "./InfraiProvider.js";
import type { ChatMessage, ChatOptions } from "../modules/ai-runtime.js";
import { InfraiError } from "../errors/index.js";
import { toInfraiError } from "./_util.js";

export interface UseStreamingChatOptions extends Omit<ChatOptions, "messages" | "stream"> {
  initialMessages?: ChatMessage[];
  onError?: (err: InfraiError) => void;
  onChunk?: (delta: string) => void;
}

export function useStreamingChat(opts: UseStreamingChatOptions = {}) {
  const client = useInfrai();
  const [messages, setMessages] = useState<ChatMessage[]>(opts.initialMessages ?? []);
  const [input, setInput] = useState("");
  const [isStreaming, setStreaming] = useState(false);
  const [partial, setPartial] = useState("");
  const [error, setError] = useState<InfraiError | null>(null);
  const ctrlRef = useRef<AbortController | null>(null);

  const cancel = useCallback(() => {
    ctrlRef.current?.abort();
    ctrlRef.current = null;
    setStreaming(false);
  }, []);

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
      setPartial("");
      setStreaming(true);
      setError(null);
      const ctrl = new AbortController();
      ctrlRef.current = ctrl;
      let acc = "";
      try {
        const { initialMessages: _im, onError: _oe, onChunk: _oc, ...rest } = opts as Record<string, unknown> & { initialMessages?: unknown; onError?: unknown; onChunk?: unknown };
        for await (const chunk of client.ai.streamChat({
          ...(rest as unknown as ChatOptions),
          messages: nextMessages,
          signal: ctrl.signal,
        })) {
          const delta = chunk.delta?.content ?? "";
          if (delta) {
            acc += delta;
            setPartial(acc);
            opts.onChunk?.(delta);
          }
        }
        setMessages((m) => [...m, { role: "assistant", content: acc }]);
      } catch (e) {
        const err = e instanceof InfraiError ? e : toInfraiError(e);
        setError(err);
        opts.onError?.(err);
      } finally {
        setStreaming(false);
        setPartial("");
        ctrlRef.current = null;
      }
    },
    [client, input, messages, opts],
  );

  return { messages, input, setInput, send, cancel, isStreaming, partial, error };
}
