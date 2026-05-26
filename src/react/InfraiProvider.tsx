/** React context provider that scopes an InfraiClient to a subtree. */
import { createContext, useContext, useMemo, type ReactNode } from "react";
import { InfraiClient, type InfraiClientOptions } from "../client.js";

const Ctx = createContext<InfraiClient | null>(null);

export interface InfraiProviderProps {
  client?: InfraiClient;
  options?: InfraiClientOptions;
  children: ReactNode;
}

export function InfraiProvider(props: InfraiProviderProps) {
  const client = useMemo(() => {
    if (props.client) return props.client;
    if (!props.options)
      throw new Error("<InfraiProvider/>: provide `client` or `options.apiKey`");
    return new InfraiClient(props.options);
  }, [props.client, props.options]);
  return <Ctx.Provider value={client}>{props.children}</Ctx.Provider>;
}

export function useInfrai(): InfraiClient {
  const c = useContext(Ctx);
  if (!c)
    throw new Error("useInfrai must be called within <InfraiProvider/>");
  return c;
}
