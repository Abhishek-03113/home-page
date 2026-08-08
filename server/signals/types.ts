export type SignalSeverity = "info" | "success" | "warning" | "error";

/** Normalized signal persisted and returned to the client (no secrets / raw API shapes). */
export type Signal = {
  id: string;
  source: string;
  type: string;
  title: string;
  description?: string;
  timestamp: string;
  severity?: SignalSeverity;
  metadata?: Record<string, unknown>;
  url?: string;
};

/** Connector output before persistence — includes server-only dedupe key. */
export type FetchedSignal = Signal & {
  dedupeKey: string;
};

export type SignalConnectorContext = {
  now: Date;
};

export type SignalConnector<TConfig = unknown> = {
  type: string;
  fetchSignals(config: TConfig, context: SignalConnectorContext): Promise<FetchedSignal[]>;
};

export type SignalSourceRow = {
  id: string;
  name: string;
  type: string;
  enabled: number;
  config: string;
  refresh_interval: number;
  last_checked_at: string | null;
  last_error: string | null;
  created_at: string;
  updated_at: string;
};

export type SignalRow = {
  id: string;
  source_id: string;
  type: string;
  title: string;
  description: string | null;
  url: string | null;
  severity: string | null;
  timestamp: string;
  metadata: string;
  dedupe_key: string;
  created_at: string;
};
