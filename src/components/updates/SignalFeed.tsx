import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowUpRight, MessageSquare, Video } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  actionsStatusLabel,
  calendarCallState,
  deploymentStatusLabel,
  formatDurationMinutes,
  formatEndsIn,
  formatSignalClockTime,
  formatSignalTimeAgo,
  formatStartsIn,
  groupSignalsBySection,
  isCalendarCall,
  signalActionsStatus,
  signalActionsUrl,
  signalComments,
  signalDeploymentEnvironment,
  signalDeploymentStatus,
  signalDeploymentUrl,
  signalDiscussionUrl,
  signalDurationMinutes,
  signalEndTime,
  signalPoints,
  signalReadUrl,
  signalRepository,
  signalSourceLabel,
  useInfiniteSignals,
  type Signal,
  type SignalFilter,
} from "@/queries/signals";
import { connectGoogleCalendar, useCalendarStatus } from "@/queries/calendar";
import { localIntegrationsAvailable } from "@/lib/api";
import { useSettings } from "@/state/settings";

const ALL_FILTERS: { id: SignalFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "google_calendar", label: "Today" },
  { id: "github", label: "GitHub" },
  { id: "hacker_news", label: "Hacker News" },
];

const REMOTE_FILTERS: { id: SignalFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "hacker_news", label: "Hacker News" },
];

const actionLinkClass =
  "inline-flex items-center gap-1 rounded-md border border-white/8 bg-white/3 px-2 py-1 text-[10px] text-foreground/70 transition-colors hover:border-white/15 hover:bg-white/6 hover:text-foreground";

function isHn(signal: Signal) {
  return signal.source === "hacker_news";
}

function isGithub(signal: Signal) {
  return signal.source === "github";
}

function ExternalLink({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
    </a>
  );
}

function CalendarCallItem({
  signal,
  state,
  nowMs,
}: {
  signal: Signal;
  state: "now" | "next" | "later" | "past";
  nowMs: number;
}) {
  const endTime = signalEndTime(signal);
  const duration = signalDurationMinutes(signal);
  const clock = formatSignalClockTime(signal.timestamp);
  const endsIn = endTime ? formatEndsIn(endTime, nowMs) : undefined;
  const startsIn = formatStartsIn(signal.timestamp, nowMs);

  return (
    <article
      className={cn(
        "relative border-b border-white/6 py-5 pl-4 last:border-b-0",
        "before:absolute before:left-0 before:top-6 before:h-7 before:w-0.75 before:rounded-full before:bg-[oklch(0.72_0.12_145)]",
        state === "now" && "before:bg-accent before:shadow-[0_0_10px_var(--accent)]",
      )}
    >
      <div className="mb-2 flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-muted-foreground/70">
        {state === "now" ? (
          <span className="inline-flex items-center gap-1.5 font-bold tracking-[0.09em] text-accent">
            <span className="size-1.5 animate-pulse rounded-full bg-accent" />
            Now
          </span>
        ) : state === "next" ? (
          <span className="font-bold tracking-[0.09em] text-foreground/80">
            {startsIn ?? "Next"}
          </span>
        ) : (
          <span>{clock}</span>
        )}
        <span className="text-muted-foreground/40">·</span>
        <span className="font-bold tracking-[0.09em] text-[oklch(0.78_0.08_145)]">
          {signalSourceLabel(signal.source)}
        </span>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <div className="min-w-0 flex-1">
          <h4 className="max-w-152 text-[15px] font-medium leading-snug tracking-tight text-foreground/90">
            {signal.title}
          </h4>
          <p className="mt-2 text-[11px] text-muted-foreground/80">
            {state === "now" && endsIn
              ? endsIn
              : signal.description ||
                (duration != null ? formatDurationMinutes(duration) : null)}
          </p>
        </div>

        {signal.url ? (
          <ExternalLink
            href={signal.url}
            className={cn(actionLinkClass, "shrink-0 self-start uppercase tracking-wider")}
          >
            <Video className="size-3" />
            Join
          </ExternalLink>
        ) : null}
      </div>
    </article>
  );
}

function SignalItem({ signal }: { signal: Signal }) {
  const points = signalPoints(signal);
  const comments = signalComments(signal);
  const discussionUrl = signalDiscussionUrl(signal);
  const readUrl = signalReadUrl(signal);
  const actionsUrl = signalActionsUrl(signal);
  const actionsStatus = signalActionsStatus(signal);
  const deploymentUrl = signalDeploymentUrl(signal);
  const deploymentStatus = signalDeploymentStatus(signal);
  const deploymentEnvironment = signalDeploymentEnvironment(signal);
  const repo = signalRepository(signal);
  const titleHref = readUrl ?? discussionUrl ?? "#";

  return (
    <article
      className={cn(
        "relative border-b border-white/6 py-5 pl-4 last:border-b-0",
        "before:absolute before:left-0 before:top-6 before:h-7 before:w-0.75 before:rounded-full before:bg-white/10",
        isHn(signal) && "before:bg-[oklch(0.75_0.12_70)]",
        isGithub(signal) && "before:bg-[oklch(0.72_0.1_250)]",
      )}
    >
      <div className="mb-2 flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-muted-foreground/70">
        <span>{formatSignalTimeAgo(signal.timestamp)}</span>
        <span className="text-muted-foreground/40">·</span>
        <span
          className={cn(
            "font-bold tracking-[0.09em]",
            isHn(signal) && "text-[oklch(0.78_0.1_70)]",
            isGithub(signal) && "text-[oklch(0.75_0.08_250)]",
          )}
        >
          {signalSourceLabel(signal.source)}
        </span>
        {repo ? (
          <>
            <span className="text-muted-foreground/40">·</span>
            <span className="normal-case tracking-normal">{repo}</span>
          </>
        ) : null}
      </div>

      <h4 className="max-w-152 text-[15px] font-medium leading-snug tracking-tight text-foreground/90">
        <ExternalLink
          href={titleHref}
          className="transition-colors hover:text-accent hover:underline hover:underline-offset-4"
        >
          {signal.title}
        </ExternalLink>
      </h4>

      {isHn(signal) && (
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-[11px] text-muted-foreground">
          {points != null ? (
            <span>
              <strong className="font-semibold text-foreground/70">+{points}</strong> points
            </span>
          ) : null}
          {comments != null ? (
            discussionUrl ? (
              <ExternalLink
                href={discussionUrl}
                className="inline-flex items-center gap-1.5 transition-colors hover:text-foreground/80"
              >
                <MessageSquare className="size-3 opacity-70" />
                <strong className="font-semibold text-foreground/70">{comments}</strong> comments
              </ExternalLink>
            ) : (
              <span>
                <strong className="font-semibold text-foreground/70">{comments}</strong> comments
              </span>
            )
          ) : null}

          <div className="ml-auto flex items-center gap-1.5">
            {discussionUrl ? (
              <ExternalLink href={discussionUrl} className={actionLinkClass}>
                <MessageSquare className="size-3" />
                Discuss
              </ExternalLink>
            ) : null}
            {readUrl ? (
              <ExternalLink href={readUrl} className={actionLinkClass}>
                <ArrowUpRight className="size-3" />
                Read
              </ExternalLink>
            ) : null}
          </div>
        </div>
      )}

      {isGithub(signal) && (
        <div className="mt-3 space-y-2.5">
          <p className="text-[11px] text-muted-foreground/80">latest commit</p>
          <div className="flex flex-wrap gap-1.5">
            {signal.url ? (
              <ExternalLink href={signal.url} className={actionLinkClass}>
                <ArrowUpRight className="size-3" />
                Commit
              </ExternalLink>
            ) : null}
            {actionsStatus ? (
              actionsUrl ? (
                <ExternalLink
                  href={actionsUrl}
                  className={cn(
                    actionLinkClass,
                    actionsStatus === "success" && "text-accent",
                    actionsStatus === "failure" && "text-destructive",
                  )}
                >
                  {actionsStatusLabel(actionsStatus)}
                </ExternalLink>
              ) : (
                <span
                  className={cn(
                    actionLinkClass,
                    actionsStatus === "success" && "text-accent",
                    actionsStatus === "failure" && "text-destructive",
                  )}
                >
                  {actionsStatusLabel(actionsStatus)}
                </span>
              )
            ) : null}
            {deploymentStatus ? (
              deploymentUrl ? (
                <ExternalLink
                  href={deploymentUrl}
                  className={cn(
                    actionLinkClass,
                    deploymentStatus === "success" && "text-accent",
                    deploymentStatus === "failure" && "text-destructive",
                  )}
                >
                  {deploymentStatusLabel(deploymentStatus, deploymentEnvironment)}
                </ExternalLink>
              ) : (
                <span
                  className={cn(
                    actionLinkClass,
                    deploymentStatus === "success" && "text-accent",
                    deploymentStatus === "failure" && "text-destructive",
                  )}
                >
                  {deploymentStatusLabel(deploymentStatus, deploymentEnvironment)}
                </span>
              )
            ) : null}
          </div>
        </div>
      )}

      {!isHn(signal) && !isGithub(signal) && signal.description ? (
        <p className="mt-2 text-[11px] text-muted-foreground/80">{signal.description}</p>
      ) : null}
    </article>
  );
}

function SectionHeading({ label }: { label: string }) {
  return (
    <h4 className="mb-1 mt-5 text-[9px] font-semibold uppercase tracking-[0.18em] text-muted-foreground/70 first:mt-3">
      {label}
    </h4>
  );
}

function CalendarSection({ signals }: { signals: Signal[] }) {
  const nowMs = Date.now();

  const sorted = useMemo(
    () =>
      [...signals].sort(
        (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
      ),
    [signals],
  );

  const nextCall = useMemo(
    () => sorted.find((signal) => new Date(signal.timestamp).getTime() > nowMs),
    [sorted, nowMs],
  );

  const remaining = useMemo(
    () =>
      sorted.filter((signal) => {
        const endIso = signalEndTime(signal);
        const end = endIso
          ? new Date(endIso).getTime()
          : new Date(signal.timestamp).getTime() + 60 * 60 * 1000;
        return end > nowMs;
      }),
    [sorted, nowMs],
  );

  return (
    <section aria-label="Today">
      <SectionHeading label="Today" />
      {sorted.length === 0 ? (
        <p className="py-4 text-xs text-muted-foreground">No calls today</p>
      ) : remaining.length === 0 ? (
        <>
          {sorted.map((item) => (
            <CalendarCallItem
              key={item.id}
              signal={item}
              state="past"
              nowMs={nowMs}
            />
          ))}
          <p className="py-3 text-xs text-muted-foreground">No more calls today</p>
        </>
      ) : (
        sorted.map((item) => (
          <CalendarCallItem
            key={item.id}
            signal={item}
            state={calendarCallState(item, nowMs, nextCall?.id)}
            nowMs={nowMs}
          />
        ))
      )}
    </section>
  );
}

export function SignalFeed() {
  const settings = useSettings();
  const localIntegrations = localIntegrationsAvailable();
  const filters = useMemo(
    () => (localIntegrations ? ALL_FILTERS : REMOTE_FILTERS),
    [localIntegrations],
  );
  const [filter, setFilter] = useState<SignalFilter>("all");

  useEffect(() => {
    if (!filters.some((item) => item.id === filter)) {
      setFilter("all");
    }
  }, [filters, filter, settings.useLocalApi, settings.localApiUrl]);

  const {
    data,
    isError,
    isPending,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
  } = useInfiniteSignals(filter);
  const { data: calendarStatus } = useCalendarStatus();
  const calendarConnected = calendarStatus?.connected === true;

  const signals = data?.pages.flatMap((page) => page.signals) ?? [];
  const sections = filter === "all" ? groupSignalsBySection(signals) : null;
  const calendarOnly = useMemo(
    () => (filter === "google_calendar" ? signals.filter(isCalendarCall) : []),
    [filter, signals],
  );
  const total = data?.pages[0]?.total ?? 0;
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [filter]);

  useEffect(() => {
    const node = sentinelRef.current;
    const root = scrollRef.current;
    if (!node || !root) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry?.isIntersecting) return;
        if (!hasNextPage || isFetchingNextPage) return;
        void fetchNextPage();
      },
      { root, rootMargin: "120px", threshold: 0 },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage, filter, signals.length]);

  const showCalendarConnect =
    filter === "google_calendar" && calendarStatus !== undefined && !calendarConnected;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="shrink-0 border-b border-white/5 px-6 pb-4 pt-6 sm:px-8">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="size-2 shrink-0 animate-pulse rounded-full bg-accent shadow-[0_0_12px_var(--accent)]" />
            <h3 className="truncate text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
              Signal Feed
            </h3>
          </div>
          <span className="shrink-0 text-[10px] uppercase tracking-[0.12em] text-muted-foreground/60">
            {total} {total === 1 ? "signal" : "signals"}
          </span>
        </div>

        <div className="mt-4 flex flex-wrap gap-1.5" role="tablist" aria-label="Signal sources">
          {filters.map((item) => {
            const active = filter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(item.id)}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-[11px] transition-colors",
                  active
                    ? "border-white/15 bg-white/8 text-foreground/90"
                    : "border-white/6 bg-white/2 text-muted-foreground hover:border-white/10 hover:text-foreground/80",
                )}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </header>

      <div
        ref={scrollRef}
        className="ap3x-scroll min-h-0 flex-1 overflow-y-auto px-6 sm:px-8"
      >
        {showCalendarConnect ? (
          <div className="space-y-3 py-6">
            <p className="text-xs text-muted-foreground">
              Connect your Google Calendar to see today&apos;s calls.
            </p>
            <button
              type="button"
              onClick={() => connectGoogleCalendar()}
              className="rounded-md border border-white/10 bg-white/5 px-3 py-1.5 text-[11px] text-foreground/85 transition-colors hover:border-white/15 hover:bg-white/8"
            >
              Connect Google Calendar
            </button>
          </div>
        ) : (
          <>
            {isError && (
              <p className="py-6 text-xs text-muted-foreground">
                {filter === "google_calendar"
                  ? "Calendar unavailable. Reconnect Google Calendar in Settings or try again later."
                  : "Feed unavailable. Showing nothing for now."}
              </p>
            )}
            {!isError && isPending && signals.length === 0 && (
              <p className="py-6 text-xs text-muted-foreground">Listening for signals…</p>
            )}
            {!isError && !isPending && signals.length === 0 && filter !== "google_calendar" && (
              <p className="py-6 text-xs text-muted-foreground">No signals yet.</p>
            )}

            {!isError && filter === "google_calendar" && !isPending && (
              <CalendarSection signals={calendarOnly} />
            )}

            {sections
              ? sections.map((section) =>
                  section.source === "google_calendar" ? (
                    <CalendarSection key={section.source} signals={section.signals} />
                  ) : (
                    <section key={section.source} aria-label={section.label}>
                      <SectionHeading label={section.label} />
                      {section.signals.map((item) => (
                        <SignalItem key={item.id} signal={item} />
                      ))}
                    </section>
                  ),
                )
              : filter !== "google_calendar"
                ? signals.map((item) =>
                    isCalendarCall(item) ? (
                      <CalendarCallItem
                        key={item.id}
                        signal={item}
                        state="later"
                        nowMs={Date.now()}
                      />
                    ) : (
                      <SignalItem key={item.id} signal={item} />
                    ),
                  )
                : null}

            <div ref={sentinelRef} className="h-4" aria-hidden />

            {isFetchingNextPage && (
              <p className="pb-4 text-center text-[10px] uppercase tracking-widest text-muted-foreground/60">
                Loading more…
              </p>
            )}

            {!isError && !isPending && signals.length > 0 && !hasNextPage && (
              <div className="flex items-center gap-3 pb-6 pt-2">
                <div className="relative h-px w-16 overflow-hidden bg-foreground/10">
                  <div className="absolute inset-y-0 w-1/3 animate-[ap3x-scroll-hint_3s_infinite] bg-accent/40" />
                </div>
                <span className="text-[9px] uppercase tracking-[0.14em] text-muted-foreground/60">
                  End of stream
                </span>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
