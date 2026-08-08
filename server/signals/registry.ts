import type { SignalConnector } from "./types.ts";

const connectors = new Map<string, SignalConnector>();

export function registerSignalConnector(connector: SignalConnector) {
  connectors.set(connector.type, connector);
}

export function getSignalConnector(type: string): SignalConnector | undefined {
  return connectors.get(type);
}
