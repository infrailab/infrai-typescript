/**
 * client.ai — AI runtime surface (chat, embed, vision, image, tts, asr, live).
 *
 * SSOT: schemas/ai-runtime/*.json. Streaming uses Server-Sent Events;
 * see `streamChat()` for the AsyncIterable form.
 */
import type { HttpTransport } from "../transport/http.js";
import { InfraiError } from "../errors/index.js";
import { resolveRoute } from "../routes.js";

export interface ChatMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  name?: string;
  tool_call_id?: string;
}

export interface ChatOptions {
  messages: string | ChatMessage[];
  model?: string;
  vendor?: string;
  quality?: "low" | "medium" | "high";
  temperature?: number;
  max_tokens?: number;
  tools?: Array<{ type: "function"; function: { name: string; description?: string; parameters: object } }>;
  response_format?: { type: "json_object" | "text" } | { type: "json_schema"; schema: object };
  cache_strategy?: "vendor" | "infrai" | "none";
  batch_mode?: boolean;
  max_cost_multiplier?: number;
  timeout_seconds?: number;
  idempotency_key?: string;
  project_id?: string;
  stream?: boolean;
  signal?: AbortSignal;
}

export interface ChatResult {
  content: string;
  finish_reason: string;
  usage: { prompt_tokens: number; completion_tokens: number; total_tokens: number };
  metadata: Record<string, unknown>;
}

export interface ChatStreamChunk {
  delta: { content?: string; tool_calls?: unknown[] };
  finish_reason?: string | null;
  index?: number;
}

export interface EmbedOptions {
  input: string | string[];
  model?: string;
  vendor?: string;
  dimensions?: number;
  project_id?: string;
  idempotency_key?: string;
}

export interface EmbedResult {
  embeddings: number[][];
  model: string;
  usage: { prompt_tokens: number; total_tokens: number };
  metadata: Record<string, unknown>;
}

export interface ImageOptions {
  prompt: string;
  size?: string;
  n?: number;
  model?: string;
  vendor?: string;
  quality?: "low" | "medium" | "high" | "hd";
  reference?: string;
  signal?: AbortSignal;
}

export interface VisionOptions {
  prompt: string;
  images: Array<{ url: string } | { base64: string; mime?: string }>;
  model?: string;
  vendor?: string;
}

export interface TtsOptions {
  input: string;
  voice?: string;
  model?: string;
  vendor?: string;
  format?: "mp3" | "wav" | "ogg" | "pcm";
}

export interface AsrOptions {
  audio: { url: string } | { base64: string; mime?: string };
  language?: string;
  model?: string;
  vendor?: string;
  diarization?: boolean;
}

export interface LiveSessionToken {
  session_id: string;
  ice_servers: Array<{ urls: string[]; username?: string; credential?: string }>;
  token: string;
  expires_at: string;
}

export class AiClient {
  constructor(private readonly t: HttpTransport) {}

  /** Non-streaming chat completion. */
  async chat(opts: ChatOptions): Promise<ChatResult> {
    if (opts.stream) {
      throw new InfraiError({
        code: "INVALID_ARGUMENT",
        message: "use ai.streamChat() for stream:true",
        module: "ai-runtime",
      });
    }
    const route = resolveRoute("ai.chat");
    const r = await this.t.request<ChatResult>({
      method: route.method,
      path: route.path,
      body: normalizeChatBody(opts),
      module: "ai-runtime",
      ...(opts.idempotency_key ? { idempotencyKey: opts.idempotency_key } : {}),
      ...(opts.signal ? { signal: opts.signal } : {}),
    });
    return r.data;
  }

  /**
   * Streaming chat — yields ChatStreamChunk via SSE. Caller should
   * `for await (const chunk of ai.streamChat({...}))`.
   */
  async *streamChat(opts: ChatOptions): AsyncIterable<ChatStreamChunk> {
    const body = { ...normalizeChatBody(opts), stream: true };
    const url = this.t.baseUrl + resolveRoute("ai.chat").path;
    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.t.apiKey}`,
      "Content-Type": "application/json; charset=utf-8",
      Accept: "text/event-stream",
      "X-Infrai-Client-Lang": "ts",
    };
    const f = (globalThis as { fetch?: typeof fetch }).fetch!;
    const res = await f(url, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      ...(opts.signal ? { signal: opts.signal } : {}),
    });
    if (!res.ok || !res.body) {
      const text = await res.text().catch(() => "");
      throw new InfraiError({
        code: "STREAM_INTERRUPTED",
        message: `chat stream failed: ${res.status} ${text}`,
        module: "ai-runtime",
        httpStatus: res.status,
      });
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buf = "";
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      let idx: number;
      while ((idx = buf.indexOf("\n\n")) !== -1) {
        const event = buf.slice(0, idx);
        buf = buf.slice(idx + 2);
        const dataLine = event
          .split("\n")
          .find((l) => l.startsWith("data:"));
        if (!dataLine) continue;
        const payload = dataLine.slice(5).trim();
        if (payload === "[DONE]") return;
        try {
          yield JSON.parse(payload) as ChatStreamChunk;
        } catch {
          // ignore malformed lines (per SSE convention)
        }
      }
    }
  }

  async embed(opts: EmbedOptions): Promise<EmbedResult> {
    const route = resolveRoute("ai.embed");
    const r = await this.t.request<EmbedResult>({
      method: route.method,
      path: route.path,
      body: opts,
      module: "ai-runtime",
      ...(opts.idempotency_key ? { idempotencyKey: opts.idempotency_key } : {}),
    });
    return r.data;
  }

  async vision(opts: VisionOptions): Promise<ChatResult> {
    const route = resolveRoute("ai.vision");
    const r = await this.t.request<ChatResult>({
      method: route.method,
      path: route.path,
      body: opts,
      module: "ai-runtime",
    });
    return r.data;
  }

  async image(opts: ImageOptions): Promise<{ images: Array<{ url: string; b64?: string }> }> {
    const route = resolveRoute("ai.image");
    const r = await this.t.request<{ images: Array<{ url: string; b64?: string }> }>({
      method: route.method,
      path: route.path,
      body: opts,
      module: "ai-runtime",
      ...(opts.signal ? { signal: opts.signal } : {}),
    });
    return r.data;
  }

  async tts(opts: TtsOptions): Promise<{ audio_url: string; format: string }> {
    const route = resolveRoute("ai.tts");
    const r = await this.t.request<{ audio_url: string; format: string }>({
      method: route.method,
      path: route.path,
      body: opts,
      module: "ai-runtime",
    });
    return r.data;
  }

  async asr(opts: AsrOptions): Promise<{ text: string; language: string; segments?: unknown[] }> {
    const route = resolveRoute("ai.asr");
    const r = await this.t.request<{ text: string; language: string; segments?: unknown[] }>({
      method: route.method,
      path: route.path,
      body: opts,
      module: "ai-runtime",
    });
    return r.data;
  }

  /** Mint a short-lived token for an AI Live (WebRTC) session. */
  async liveToken(opts: { model?: string; voice?: string; ttl_seconds?: number }): Promise<LiveSessionToken> {
    const route = resolveRoute("ai.realtime.token");
    const r = await this.t.request<LiveSessionToken>({
      method: route.method,
      path: route.path,
      body: opts,
      module: "ai-runtime",
    });
    return r.data;
  }
}

function normalizeChatBody(opts: ChatOptions): Record<string, unknown> {
  const msgs =
    typeof opts.messages === "string"
      ? [{ role: "user", content: opts.messages }]
      : opts.messages;
  const out: Record<string, unknown> = { ...opts, messages: msgs };
  delete out["signal"];
  delete out["stream"];
  delete out["idempotency_key"];
  return out;
}
