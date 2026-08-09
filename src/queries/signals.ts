import { useInfiniteQuery } from "@tanstack/react-query";
import { apiGet } from "@/lib/api";
import { useSettings } from "@/state/settings";

export type SignalSeverity = "info" | "success" | "warning" | "error";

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

export type SignalFilter = "all" | "google_calendar" | "github" | "hacker_news";

/** Section order on the All feed. */
export const ALL_SECTION_ORDER = ["google_calendar", "github", "hacker_news"] as const;
export type AllSectionSource = (typeof ALL_SECTION_ORDER)[number];

export type SignalsPage = {
  signals: Signal[];
  total: number;
  hasMore: boolean;
};

export const PAGE_SIZE = 10;

export const signalsQueryKey = ["signals"] as const;

export function signalsInfiniteQueryKey(
  filter: SignalFilter,
  apiTarget: "local" | "remote" = "remote",
) {
  return [...signalsQueryKey, "infinite", filter, apiTarget] as const;
}

function sourceParam(filter: SignalFilter): string | undefined {
  if (filter === "all") return undefined;
  return filter;
}

export function useInfiniteSignals(filter: SignalFilter = "all") {
  const { useLocalApi } = useSettings();
  const apiTarget = useLocalApi ? "local" : "remote";
  return useInfiniteQuery({
    queryKey: signalsInfiniteQueryKey(filter, apiTarget),
    queryFn: async ({ pageParam }): Promise<SignalsPage> => {
      const params = new URLSearchParams({
        limit: String(PAGE_SIZE),
        offset: String(pageParam),
      });
      const source = sourceParam(filter);
      if (source) params.set("source", source);

      const data = await apiGet<SignalsPage>(`/api/signals?${params}`);
      return (
        data ?? {
          signals: [],
          total: 0,
          hasMore: false,
        }
      );
    },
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

export function signalDeploymentUrl(signal: Signal): string | undefined {
  const url = metadataObject(signal, "deployment")?.["url"];
  return typeof url === "string" && url.length > 0 ? url : undefined;
}

export function signalDeploymentStatus(signal: Signal): string | undefined {
  const status = metadataObject(signal, "deployment")?.["status"];
  return typeof status === "string" ? status : undefined;
}

export function signalDeploymentEnvironment(signal: Signal): string | undefined {
  const environment = metadataObject(signal, "deployment")?.["environment"];
  return typeof environment === "string" && environment.length > 0 ? environment : undefined;
}

export function signalSectionLabel(source: string): string {
  if (source === "google_calendar") return "Today";
  if (source === "github") return "GitHub";
  if (source === "hacker_news") return "Hacker News";
  return source;
}

export function signalSourceLabel(source: string): string {
  if (source === "hacker_news") return "HN";
  if (source === "github") return "GitHub";
  if (source === "google_calendar") return "Calendar";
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

export function deploymentStatusLabel(status: string, environment?: string): string {
  let label = "Deployment";
  if (status === "success") label = "Deployed";
  else if (status === "failure") label = "Deploy failed";
  else if (status === "in_progress") label = "Deploying";
  else if (status === "queued") label = "Deploy queued";
  else if (status === "inactive") label = "Deploy inactive";

  if (environment) return `${label} · ${environment}`;
  return label;
}

export function isCalendarCall(signal: Signal): boolean {
  return signal.source === "google_calendar";
}

export function signalEndTime(signal: Signal): string | undefined {
  const value = signal.metadata?.["endTime"];
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

export function signalDurationMinutes(signal: Signal): number | undefined {
  const value = signal.metadata?.["durationMinutes"];
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

export function signalConferenceType(signal: Signal): string | undefined {
  const value = signal.metadata?.["conferenceType"];
  return typeof value === "string" ? value : undefined;
}

export function formatSignalClockTime(iso: string): string {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return "";
  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function formatDurationMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rem = minutes % 60;
  if (rem === 0) return hours === 1 ? "1 hr" : `${hours} hr`;
  return `${hours} hr ${rem} min`;
}

export function formatEndsIn(endIso: string, nowMs: number): string | undefined {
  const end = new Date(endIso).getTime();
  if (!Number.isFinite(end)) return undefined;
  const remaining = Math.max(0, Math.round((end - nowMs) / 60_000));
  if (remaining <= 0) return "Ending now";
  return `Ends in ${formatDurationMinutes(remaining)}`;
}

export function formatStartsIn(startIso: string, nowMs: number): string | undefined {
  const start = new Date(startIso).getTime();
  if (!Number.isFinite(start)) return undefined;
  const remaining = Math.max(0, Math.round((start - nowMs) / 60_000));
  if (remaining <= 0) return "Starting now";
  return `NEXT · ${formatDurationMinutes(remaining)}`;
}

export type CalendarCallState = "now" | "next" | "later" | "past";

export function calendarCallState(
  signal: Signal,
  nowMs: number,
  nextId: string | undefined,
): CalendarCallState {
  const start = new Date(signal.timestamp).getTime();
  const endIso = signalEndTime(signal);
  const end = endIso ? new Date(endIso).getTime() : start + 60 * 60 * 1000;
  if (!Number.isFinite(start) || !Number.isFinite(end)) return "later";
  if (start <= nowMs && nowMs < end) return "now";
  if (end <= nowMs) return "past";
  if (nextId && signal.id === nextId) return "next";
  return "later";
}

