import type { FetchedSignal, Signal, SignalConnector } from "../types.ts";

type HnItem = {
  id: number;
  title?: string;
  by?: string;
  score?: number;
  descendants?: number;
  time?: number;
  url?: string;
  type?: string;
};

/** Max stories fetched in a single page request (not a feed length cap). */
const PAGE_LIMIT_MAX = 30;

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": "ap3x-signals" },
  });
  if (!res.ok) throw new Error("Hacker News source unavailable");
  return (await res.json()) as T;
}

function toSignal(item: HnItem): Signal | null {
  if (item.type !== "story" || !item.title) return null;

  const points = item.score ?? 0;
  const comments = item.descendants ?? 0;
  const discussionUrl = `https://news.ycombinator.com/item?id=${item.id}`;
  const timestamp = item.time
    ? new Date(item.time * 1000).toISOString()
    : new Date().toISOString();

  return {
    id: `hn:${item.id}`,
    source: "hacker_news",
    type: "story",
    title: item.title,
    description: `${points} points · ${comments} comments`,
    timestamp,
    severity: "info",
    url: item.url || discussionUrl,
    metadata: {
      points,
      comments,
      author: item.by,
      storyUrl: item.url,
      discussionUrl,
    },
  };
}

/**
 * Live-paginated HN top stories — never persisted.
 * Pages through the full topstories list via offset/limit (typically ~500 IDs).
 */
export async function fetchHackerNewsPage(opts?: {
  offset?: number;
  limit?: number;
}): Promise<{ signals: Signal[]; total: number; hasMore: boolean }> {
  const limit = Math.min(Math.max(opts?.limit ?? 20, 1), PAGE_LIMIT_MAX);
  const offset = Math.max(opts?.offset ?? 0, 0);

  const ids = await fetchJson<number[]>(
    "https://hacker-news.firebaseio.com/v0/topstories.json",
  );
  const total = ids.length;
  const pageIds = ids.slice(offset, offset + limit);

  const items = await Promise.all(
    pageIds.map(async (id) => {
      try {
        return await fetchJson<HnItem>(
          `https://hacker-news.firebaseio.com/v0/item/${id}.json`,
        );
      } catch {
        return null;
      }
    }),
  );

  const signals: Signal[] = [];
  for (const item of items) {
    if (!item) continue;
    const signal = toSignal(item);
    if (signal) signals.push(signal);
  }

  return {
    signals,
    total,
    hasMore: offset + pageIds.length < total,
  };
}

/** Registry connector — used only for health checks; listing is always live. */
export const hackerNewsConnector: SignalConnector = {
  type: "hacker_news",

  async fetchSignals(_config, _context): Promise<FetchedSignal[]> {
    const { signals } = await fetchHackerNewsPage({ offset: 0, limit: 1 });
    return signals.map((signal) => ({
      ...signal,
      dedupeKey: `hacker_news:story:${signal.id}`,
    }));
  },
};
