import { useInfiniteQuery } from "@tanstack/react-query";
import { fetchGithub, fetchHackerNews } from "@/lib/signal-sources";
import { readRepositories } from "@/queries/github-repositories";

export type Signal = {
  id: string;
  source: string;
  title: string;
  timestamp: string;
  metadata?: Record<string, unknown>;
  url?: string;
};

export type SignalFilter = "all" | "github" | "hacker_news";

/** Section order on the All feed. */
export const ALL_SECTION_ORDER = ["github", "hacker_news"] as const;

export type SignalsPage = {
  signals: Signal[];
  total: number;
  hasMore: boolean;
};

export const PAGE_SIZE = 10;

export const signalsQueryKey = ["signals"] as const;

async function fetchSignals(filter: SignalFilter, offset: number): Promise<SignalsPage> {
  if (filter === "hacker_news") return fetchHackerNews(offset, PAGE_SIZE);

  if (filter === "github") {
    const signals = await fetchGithub(readRepositories());
    return { signals, total: signals.length, hasMore: false };
  }

  // GitHub leads the first page only. If it is down, Hacker News still shows.
  const [github, news] = await Promise.all([
    offset === 0 ? fetchGithub(readRepositories()).catch(() => []) : [],
    fetchHackerNews(offset, PAGE_SIZE),
  ]);
  return { ...news, signals: [...github, ...news.signals], total: github.length + news.total };
}

export function useInfiniteSignals(filter: SignalFilter = "all") {
  return useInfiniteQuery({
    queryKey: [...signalsQueryKey, filter] as const,
    queryFn: ({ pageParam }) => fetchSignals(filter, pageParam),
    initialPageParam: 0,
    getNextPageParam: (lastPage, _pages, lastPageParam) =>
      lastPage.hasMore ? lastPageParam + PAGE_SIZE : undefined,
    staleTime: 60_000,
    refetchInterval: 5 * 60_000,
  });
}

export type SignalSection = {
  source: string;
  label: string;
  signals: Signal[];
};

/** Group a flat (source-ordered) list into All-feed sections. */
export function groupSignalsBySection(signals: Signal[]): SignalSection[] {
  const buckets = new Map<string, Signal[]>();
  for (const signal of signals) {
    const list = buckets.get(signal.source);
    if (list) list.push(signal);
    else buckets.set(signal.source, [signal]);
  }

  const sections: SignalSection[] = [];
  const seen = new Set<string>();

  for (const source of ALL_SECTION_ORDER) {
    const items = buckets.get(source);
    if (!items?.length) continue;
    sections.push({
      source,
      label: signalSectionLabel(source),
      signals: items,
    });
    seen.add(source);
  }

  for (const [source, items] of buckets) {
    if (seen.has(source) || items.length === 0) continue;
    sections.push({
      source,
      label: signalSectionLabel(source),
      signals: items,
    });
  }

  return sections;
}

export function formatSignalTimeAgo(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(ms) || ms < 0) return "now";
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
}

export function signalPoints(signal: Signal): number | undefined {
  const value = signal.metadata?.["points"];
  return typeof value === "number" ? value : undefined;
}

export function signalComments(signal: Signal): number | undefined {
  const value = signal.metadata?.["comments"];
  return typeof value === "number" ? value : undefined;
}

export function signalDiscussionUrl(signal: Signal): string | undefined {
  const value = signal.metadata?.["discussionUrl"];
  if (typeof value === "string" && value.length > 0) return value;
  if (signal.source === "hacker_news" && signal.url?.includes("news.ycombinator.com")) {
    return signal.url;
  }
  return undefined;
}

export function signalReadUrl(signal: Signal): string | undefined {
  const storyUrl = signal.metadata?.["storyUrl"];
  if (typeof storyUrl === "string" && storyUrl.length > 0) return storyUrl;
  if (signal.source === "hacker_news") return undefined;
  return signal.url;
}

export function signalRepository(signal: Signal): string | undefined {
  const value = signal.metadata?.["repository"];
  return typeof value === "string" ? value : undefined;
}

function metadataObject(signal: Signal, key: string): Record<string, unknown> | undefined {
  const value = signal.metadata?.[key];
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  return value as Record<string, unknown>;
}

export function signalActionsUrl(signal: Signal): string | undefined {
  const runUrl = metadataObject(signal, "actions")?.["runUrl"];
  return typeof runUrl === "string" && runUrl.length > 0 ? runUrl : undefined;
}

export function signalActionsStatus(signal: Signal): string | undefined {
  const status = metadataObject(signal, "actions")?.["status"];
  return typeof status === "string" ? status : undefined;
}

export function signalSectionLabel(source: string): string {
  if (source === "github") return "GitHub";
  if (source === "hacker_news") return "Hacker News";
  return source;
}

export function signalSourceLabel(source: string): string {
  if (source === "hacker_news") return "HN";
  if (source === "github") return "GitHub";
  return source;
}

export function actionsStatusLabel(status: string): string {
  if (status === "success") return "Actions passed";
  if (status === "failure") return "Actions failed";
  if (status === "in_progress") return "Actions running";
  if (status === "queued") return "Actions queued";
  if (status === "cancelled") return "Actions cancelled";
  return "Actions";
}
