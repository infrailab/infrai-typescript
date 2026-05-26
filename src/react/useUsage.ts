/** React hook to read account balance + recent cost. */
import { useCallback, useEffect, useState } from "react";
import { useInfrai } from "./InfraiProvider.js";
import { InfraiError } from "../errors/index.js";
import { toInfraiError } from "./_util.js";

export interface UsageSnapshot {
  balance_usd: number;
  currency: string;
}

export function useUsage(opts: { autoRefreshSec?: number } = {}) {
  const client = useInfrai();
  const [snapshot, setSnapshot] = useState<UsageSnapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<InfraiError | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await client.account.balance();
      setSnapshot(r);
    } catch (e) {
      setError(toInfraiError(e));
    } finally {
      setLoading(false);
    }
  }, [client]);

  useEffect(() => {
    refresh();
    if (opts.autoRefreshSec && opts.autoRefreshSec > 0) {
      const id = setInterval(refresh, opts.autoRefreshSec * 1000);
      return () => clearInterval(id);
    }
    return undefined;
  }, [opts.autoRefreshSec, refresh]);

  return { snapshot, loading, error, refresh };
}
