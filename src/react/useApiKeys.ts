/** React hook for listing / rotating account API keys. Implemented against
 *  the BYOK surface for now (the same surface manages first-party project
 *  keys via provider="infrai"). */
import { useCallback, useEffect, useState } from "react";
import { useInfrai } from "./InfraiProvider.js";
import { InfraiError } from "../errors/index.js";
import { toInfraiError } from "./_util.js";
import type { ByokKey } from "../byok.js";

export function useApiKeys() {
  const client = useInfrai();
  const [keys, setKeys] = useState<ByokKey[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<InfraiError | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await client.byok.list();
      setKeys(r.items);
    } catch (e) {
      setError(toInfraiError(e));
    } finally {
      setLoading(false);
    }
  }, [client]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { keys, loading, error, refresh };
}
