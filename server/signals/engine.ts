import { db } from "../db/client.ts";
import { fetchTodayGoogleCalendarCalls } from "./connectors/google-calendar.ts";
import { fetchHackerNewsPage } from "./connectors/hacker-news.ts";
import { getSignalConnector } from "./registry.ts";
import type { FetchedSignal, Signal, SignalRow, SignalSourceRow } from "./types.ts";

/** Live sources are fetched on read and never written to the signals table. */
const LIVE_SOURCES = new Set(["hacker_news", "google_calendar"]);

async function safeCalendarCalls(): Promise<Signal[]> {
  try {
    return await fetchTodayGoogleCalendarCalls();
  } catch (err) {
    const message = err instanceof Error ? err.message : "GOOGLE_CALENDAR_UNAVAILABLE";
    // Not connected / reconnect needed is expected — omit calendar from the mixed feed.
    if (
      message === "GOOGLE_CALENDAR_NOT_CONNECTED" ||
      message === "GOOGLE_CALENDAR_RECONNECT_REQUIRED" ||
      message === "GOOGLE_CALENDAR_NOT_CONFIGURED"
    ) {
      return [];
    }
    console.error("[signals] google_calendar unavailable:", message);
    return [];
  }
}

function parseMetadata(raw: string): Record<string, unknown> | undefined {
  try {
    const value = JSON.parse(raw) as unknown;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      return value as Record<string, unknown>;
    }
  } catch {
    /* ignore */
  }
  return undefined;
}

function rowToSignal(row: SignalRow, sourceType: string): Signal {
  return {
    id: row.id,
    source: sourceType,
    type: row.type,
    title: row.title,
    description: row.description ?? undefined,
    timestamp: row.timestamp,
    severity: (row.severity as Signal["severity"]) ?? undefined,
    url: row.url ?? undefined,
    metadata: parseMetadata(row.metadata),
  };
}

export function listEnabledSources(): SignalSourceRow[] {
  return db
    .prepare(`SELECT * FROM signal_sources WHERE enabled = 1`)
    .all() as SignalSourceRow[];
}

export function getSource(id: string): SignalSourceRow | undefined {
  return db.prepare(`SELECT * FROM signal_sources WHERE id = ?`).get(id) as
    | SignalSourceRow
    | undefined;
}

export type ListSignalsResult = {
  signals: Signal[];
  total: number;
  hasMore: boolean;
};

function listStoredSignals(opts: {
  source?: string;
  limit?: number;
  offset?: number;
}): ListSignalsResult {
  const limit = Math.min(Math.max(opts.limit ?? 20, 1), 50);
  const offset = Math.max(opts.offset ?? 0, 0);

  if (opts.source) {
    const totalRow = db
      .prepare(
        `SELECT COUNT(*) AS count
         FROM signals s
         JOIN signal_sources src ON src.id = s.source_id
         WHERE src.type = ?`,
      )
      .get(opts.source) as { count: number };
    const total = totalRow.count;
    const rows = db
      .prepare(
        `SELECT s.*, src.type AS source_type
         FROM signals s
         JOIN signal_sources src ON src.id = s.source_id
         WHERE src.type = ?
         ORDER BY s.timestamp DESC
         LIMIT ? OFFSET ?`,
      )
      .all(opts.source, limit, offset) as Array<SignalRow & { source_type: string }>;
    return {
      signals: rows.map((row) => rowToSignal(row, row.source_type)),
      total,
      hasMore: offset + rows.length < total,
    };
  }

  const totalRow = db
    .prepare(
      `SELECT COUNT(*) AS count
       FROM signals s
       JOIN signal_sources src ON src.id = s.source_id
       WHERE src.type NOT IN ('hacker_news', 'google_calendar')`,
    )
    .get() as { count: number };
  const total = totalRow.count;
  const rows = db
    .prepare(
      `SELECT s.*, src.type AS source_type
       FROM signals s
       JOIN signal_sources src ON src.id = s.source_id
       WHERE src.type NOT IN ('hacker_news', 'google_calendar')
       ORDER BY s.timestamp DESC
       LIMIT ? OFFSET ?`,
    )
    .all(limit, offset) as Array<SignalRow & { source_type: string }>;
  return {
    signals: rows.map((row) => rowToSignal(row, row.source_type)),
    total,
    hasMore: offset + rows.length < total,
  };
}

function listStoredGithubSignals(): Signal[] {
  const rows = db
    .prepare(
      `SELECT s.*, src.type AS source_type
       FROM signals s
       JOIN signal_sources src ON src.id = s.source_id
       WHERE src.type = 'github'
       ORDER BY s.timestamp DESC`,
    )
    .all() as Array<SignalRow & { source_type: string }>;
  return rows.map((row) => rowToSignal(row, row.source_type));
}

/**
 * Mixed feed ordered by integration section:
 * 1. Google Calendar (when available)
 * 2. GitHub
 * 3. Hacker News
 */
async function listAllBySourceOrder(opts: {
  limit: number;
  offset: number;
}): Promise<ListSignalsResult> {
  const { limit, offset } = opts;
  const calendar = await safeCalendarCalls();
  const github = listStoredGithubSignals();
  const prefix = [...calendar, ...github];
  const prefixLen = prefix.length;

  if (offset + limit <= prefixLen) {
    const hnMeta = await fetchHackerNewsPage({ offset: 0, limit: 1 });
    const total = prefixLen + hnMeta.total;
    const signals = prefix.slice(offset, offset + limit);
    return {
      signals,
      total,
      hasMore: offset + signals.length < total,
    };
  }

  const hnOffset = Math.max(0, offset - prefixLen);
  const needFromHn = offset < prefixLen ? limit - (prefixLen - offset) : limit;
  const hn = await fetchHackerNewsPage({ offset: hnOffset, limit: needFromHn });

  const fromPrefix = offset < prefixLen ? prefix.slice(offset) : [];
  const signals = [...fromPrefix, ...hn.signals].slice(0, limit);
  const total = prefixLen + hn.total;

  return {
    signals,
    total,
    hasMore: offset + signals.length < total,
  };
}

/** List signals. Calendar + HN are live; GitHub comes from SQLite. "All" is section-ordered. */
export async function listSignals(opts?: {
  source?: string;
  limit?: number;
  offset?: number;
}): Promise<ListSignalsResult> {
  const limit = Math.min(Math.max(opts?.limit ?? 20, 1), 50);
  const offset = Math.max(opts?.offset ?? 0, 0);
  const source = opts?.source;

  if (source === "hacker_news") {
    return fetchHackerNewsPage({ offset, limit });
  }

  if (source === "google_calendar") {
    try {
      const signals = await fetchTodayGoogleCalendarCalls();
      const page = signals.slice(offset, offset + limit);
      return {
        signals: page,
        total: signals.length,
        hasMore: offset + page.length < signals.length,
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : "GOOGLE_CALENDAR_UNAVAILABLE";
      if (
        message === "GOOGLE_CALENDAR_NOT_CONNECTED" ||
        message === "GOOGLE_CALENDAR_RECONNECT_REQUIRED"
      ) {
        throw new Error("Google Calendar is not connected. Reconnect to continue.");
      }
      if (message === "GOOGLE_CALENDAR_ACCESS_DENIED") {
        throw new Error("Google Calendar access was denied.");
      }
      if (message === "GOOGLE_CALENDAR_NOT_CONFIGURED") {
        throw new Error("Google Calendar is not configured on the server.");
      }
      throw new Error("Google Calendar is temporarily unavailable.");
    }
  }

  if (source) {
    return listStoredSignals({ source, limit, offset });
  }

  return listAllBySourceOrder({ limit, offset });
}

function upsertSignals(sourceId: string, signals: FetchedSignal[]) {
  const upsert = db.prepare(`
    INSERT INTO signals (
      id, source_id, type, title, description, url, severity,
      timestamp, metadata, dedupe_key
    ) VALUES (
      @id, @source_id, @type, @title, @description, @url, @severity,
      @timestamp, @metadata, @dedupe_key
    )
    ON CONFLICT(source_id, dedupe_key) DO UPDATE SET
      type = excluded.type,
      title = excluded.title,
      description = excluded.description,
      url = excluded.url,
      severity = excluded.severity,
      timestamp = excluded.timestamp,
      metadata = excluded.metadata
  `);

  const run = db.transaction(() => {
    for (const signal of signals) {
      upsert.run({
        id: signal.id,
        source_id: sourceId,
        type: signal.type,
        title: signal.title,
        description: signal.description ?? null,
        url: signal.url ?? null,
        severity: signal.severity ?? null,
        timestamp: signal.timestamp,
        metadata: JSON.stringify(signal.metadata ?? {}),
        dedupe_key: signal.dedupeKey,
      });
    }
  });
  run();
}

function markSourceSuccess(id: string) {
  db.prepare(
    `UPDATE signal_sources
     SET last_checked_at = datetime('now'), last_error = NULL, updated_at = datetime('now')
     WHERE id = ?`,
  ).run(id);
}

function markSourceError(id: string, message: string) {
  db.prepare(
    `UPDATE signal_sources
     SET last_checked_at = datetime('now'), last_error = @error, updated_at = datetime('now')
     WHERE id = @id`,
  ).run({ id, error: message.slice(0, 500) });
}

/** Refresh a single source. Live sources are health-checked only (never persisted). */
export async function refreshSource(sourceId: string): Promise<{ ok: boolean; error?: string }> {
  const source = getSource(sourceId);
  if (!source) return { ok: false, error: "Source not found" };
  if (!source.enabled) return { ok: false, error: "Source disabled" };

  if (LIVE_SOURCES.has(source.type)) {
    try {
      if (source.type === "hacker_news") {
        await fetchHackerNewsPage({ offset: 0, limit: 1 });
      } else if (source.type === "google_calendar") {
        await fetchTodayGoogleCalendarCalls();
      } else {
        throw new Error("Source unavailable");
      }
      markSourceSuccess(sourceId);
      return { ok: true };
    } catch (err) {
      const message = err instanceof Error ? err.message : "Source unavailable";
      markSourceError(sourceId, message);
      return { ok: false, error: message };
    }
  }

  const connector = getSignalConnector(source.type);
  if (!connector) {
    const error = "Connector unavailable";
    markSourceError(sourceId, error);
    return { ok: false, error };
  }

  let config: unknown = {};
  try {
    config = JSON.parse(source.config || "{}") as unknown;
  } catch {
    config = {};
  }

  try {
    const signals = await connector.fetchSignals(config, { now: new Date() });
    upsertSignals(sourceId, signals);
    markSourceSuccess(sourceId);
    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Source unavailable";
    console.error(`[signals] refresh failed for ${sourceId}:`, message);
    markSourceError(sourceId, message);
    return { ok: false, error: message };
  }
}

export async function refreshDueSources() {
  const sources = listEnabledSources();
  const now = Date.now();

  for (const source of sources) {
    if (LIVE_SOURCES.has(source.type)) continue;
    const intervalMs = Math.max(source.refresh_interval, 60) * 1000;
    const lastMs = source.last_checked_at ? parseSqliteUtc(source.last_checked_at) : 0;
    if (lastMs && now - lastMs < intervalMs) continue;
    await refreshSource(source.id);
  }
}

function parseSqliteUtc(value: string): number {
  const iso = value.includes("T") ? value : value.replace(" ", "T");
  const withZ = /Z$|[+-]\d{2}:\d{2}$/.test(iso) ? iso : `${iso}Z`;
  const ms = Date.parse(withZ);
  return Number.isFinite(ms) ? ms : 0;
}
