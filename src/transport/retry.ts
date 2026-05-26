/**
 * Exponential backoff helper. Honors the SSOT
 * `RETRY_POLICY_DEFAULT` (initial 100ms, max 5000ms, jitter true).
 */
import { RETRY_POLICY_DEFAULT } from "../errors/generated.js";

export interface BackoffOptions {
  initialMs?: number;
  maxMs?: number;
  jitter?: boolean;
}

export function computeBackoff(attempt: number, opts: BackoffOptions = {}): number {
  const initial = opts.initialMs ?? RETRY_POLICY_DEFAULT.initial_delay_ms;
  const max = opts.maxMs ?? RETRY_POLICY_DEFAULT.max_delay_ms;
  const jitter = opts.jitter ?? RETRY_POLICY_DEFAULT.jitter;
  const raw = Math.min(initial * 2 ** attempt, max);
  if (!jitter) return raw;
  // Full jitter — uniform [0, raw]
  return Math.floor(Math.random() * raw);
}

export function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, Math.max(0, ms)));
}

export async function sleepWithJitter(ms: number): Promise<void> {
  const jittered = Math.floor(ms * (0.5 + Math.random()));
  await sleep(jittered);
}
