import type { OAuth2Client } from "google-auth-library";
import { deleteGoogleCalendarCredentials } from "./google-calendar-credentials.ts";
import { getAuthorizedOAuthClient } from "./google-oauth.ts";
import type { FetchedSignal, Signal } from "../signals/types.ts";

const CALENDAR_ID = "primary";
const FETCH_TIMEOUT_MS = 15_000;

const CONFERENCE_HOST_PATTERNS: Array<{ host: RegExp; type: string; label: string }> = [
  { host: /(^|\.)meet\.google\.com$/i, type: "google_meet", label: "Google Meet" },
  { host: /(^|\.)zoom\.us$/i, type: "zoom", label: "Zoom" },
  { host: /(^|\.)teams\.microsoft\.com$/i, type: "teams", label: "Microsoft Teams" },
  { host: /(^|\.)webex\.com$/i, type: "webex", label: "Webex" },
];

/** Application-level event model — never Google's raw payload. */
export type CalendarEvent = {
  id: string;
  title: string;
  start: string;
  end: string;
  location?: string;
  meetingUrl?: string;
  attendees?: number;
};

type ConferenceInfo = {
  url: string;
  type: string;
  label: string;
};

type GoogleEventDate = {
  dateTime?: string;
  date?: string;
  timeZone?: string;
};

type GoogleEntryPoint = {
  entryPointType?: string;
  uri?: string;
};

type GoogleEvent = {
  id?: string;
  summary?: string;
  description?: string;
  location?: string;
  hangoutLink?: string;
  htmlLink?: string;
  start?: GoogleEventDate;
  end?: GoogleEventDate;
  attendees?: unknown[];
  conferenceData?: {
    entryPoints?: GoogleEntryPoint[];
  };
};

type GoogleEventsResponse = {
  items?: GoogleEvent[];
};

function dayBounds(now: Date): { start: Date; end: Date } {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { start, end };
}

function classifyConferenceUrl(raw: string): ConferenceInfo | undefined {
  let parsed: URL;
  try {
    parsed = new URL(raw.trim());
  } catch {
    return undefined;
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return undefined;

  for (const entry of CONFERENCE_HOST_PATTERNS) {
    if (entry.host.test(parsed.hostname)) {
      return { url: parsed.toString(), type: entry.type, label: entry.label };
    }
  }
  return undefined;
}

function extractUrls(text: string): string[] {
  const matches = text.match(/https?:\/\/[^\s<>"{}|\\^`[\]]+/gi);
  if (!matches) return [];
  return matches.map((url) => url.replace(/[),.;]+$/g, ""));
}

function findConference(event: GoogleEvent): ConferenceInfo | undefined {
  const candidates: string[] = [];

  if (event.hangoutLink) candidates.push(event.hangoutLink);

  const videoEntry = event.conferenceData?.entryPoints?.find(
    (entry) => entry.entryPointType === "video" && entry.uri,
  );
  if (videoEntry?.uri) candidates.push(videoEntry.uri);

  for (const entry of event.conferenceData?.entryPoints ?? []) {
    if (entry.uri) candidates.push(entry.uri);
  }

  if (event.location) {
    if (/^https?:\/\//i.test(event.location)) candidates.push(event.location);
    else candidates.push(...extractUrls(event.location));
  }

  if (event.description) candidates.push(...extractUrls(event.description));

  for (const candidate of candidates) {
    const info = classifyConferenceUrl(candidate);
    if (info) return info;
  }
  return undefined;
}

function durationMinutes(start: Date, end: Date): number {
  return Math.max(1, Math.round((end.getTime() - start.getTime()) / 60_000));
}

function formatDurationLabel(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rem = minutes % 60;
  if (rem === 0) return hours === 1 ? "1 hr" : `${hours} hr`;
  return `${hours} hr ${rem} min`;
}

function isInvalidGrant(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const anyErr = err as {
    code?: unknown;
    response?: { data?: { error?: unknown }; status?: number };
    message?: unknown;
  };
  if (typeof anyErr.message === "string" && /invalid_grant/i.test(anyErr.message)) {
    return true;
  }
  return anyErr.response?.data?.error === "invalid_grant";
}

function mapGoogleHttpError(status: number): never {
  if (status === 401) throw new Error("GOOGLE_CALENDAR_RECONNECT_REQUIRED");
  if (status === 403) throw new Error("GOOGLE_CALENDAR_ACCESS_DENIED");
  if (status === 404) throw new Error("GOOGLE_CALENDAR_UNAVAILABLE");
  if (status === 429) throw new Error("GOOGLE_CALENDAR_RATE_LIMITED");
  throw new Error("GOOGLE_CALENDAR_UNAVAILABLE");
}

async function calendarRequest<T>(
  client: OAuth2Client,
  url: string,
  params: Record<string, string>,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await client.request<T>({
      url,
      params,
      signal: controller.signal,
    });
    return res.data;
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error("GOOGLE_CALENDAR_UNAVAILABLE");
    }
    if (isInvalidGrant(err)) {
      deleteGoogleCalendarCredentials();
      throw new Error("GOOGLE_CALENDAR_RECONNECT_REQUIRED");
    }
    const status =
      err && typeof err === "object" && "response" in err
        ? (err as { response?: { status?: number } }).response?.status
        : undefined;
    if (typeof status === "number") mapGoogleHttpError(status);
    throw new Error("GOOGLE_CALENDAR_UNAVAILABLE");
  } finally {
    clearTimeout(timer);
  }
}

function normalizeEvent(event: GoogleEvent): CalendarEvent | undefined {
  const startRaw = event.start?.dateTime;
  const endRaw = event.end?.dateTime;
  // Skip all-day events (date-only).
  if (!startRaw || !endRaw || event.start?.date || event.end?.date) return undefined;

  const start = new Date(startRaw);
  const end = new Date(endRaw);
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime())) return undefined;

  const id = event.id?.trim() || `${start.toISOString()}:${event.summary ?? "event"}`;
  const conference = findConference(event);
  const location = event.location?.trim() || undefined;
  const attendees = Array.isArray(event.attendees) ? event.attendees.length : undefined;

  return {
    id,
    title: event.summary?.trim() || "Untitled meeting",
    start: start.toISOString(),
    end: end.toISOString(),
    ...(location ? { location } : {}),
    ...(conference ? { meetingUrl: conference.url } : {}),
    ...(attendees !== undefined ? { attendees } : {}),
  };
}

function toConferenceSignal(event: CalendarEvent, conference: ConferenceInfo): FetchedSignal {
  const minutes = durationMinutes(new Date(event.start), new Date(event.end));
  const id = `google_calendar:event:${CALENDAR_ID}:${event.id}:${event.start}`;

  return {
    id,
    source: "google_calendar",
    type: "calendar_call",
    title: event.title,
    description: `${formatDurationLabel(minutes)} · ${conference.label}`,
    timestamp: event.start,
    severity: "info",
    url: conference.url,
    metadata: {
      eventId: event.id,
      calendarId: CALENDAR_ID,
      startTime: event.start,
      endTime: event.end,
      durationMinutes: minutes,
      conferenceType: conference.type,
      ...(event.location ? { location: event.location } : {}),
      ...(event.attendees !== undefined ? { attendees: event.attendees } : {}),
    },
    dedupeKey: id,
  };
}

/** Fetch today's primary-calendar events via Google Calendar API. Never persists events. */
export async function fetchTodayCalendarEvents(now = new Date()): Promise<CalendarEvent[]> {
  const client = await getAuthorizedOAuthClient();
  const { start, end } = dayBounds(now);

  const data = await calendarRequest<GoogleEventsResponse>(
    client,
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(CALENDAR_ID)}/events`,
    {
      timeMin: start.toISOString(),
      timeMax: end.toISOString(),
      singleEvents: "true",
      orderBy: "startTime",
    },
  );

  const events: CalendarEvent[] = [];
  for (const item of data.items ?? []) {
    const normalized = normalizeEvent(item);
    if (normalized) events.push(normalized);
  }
  return events;
}

/** Today's conference calls only — live Signals feed shape. */
export async function fetchTodayGoogleCalendarCalls(now = new Date()): Promise<Signal[]> {
  const events = await fetchTodayCalendarEvents(now);
  const signals: FetchedSignal[] = [];
  const seen = new Set<string>();

  for (const event of events) {
    if (!event.meetingUrl) continue;
    const conference = classifyConferenceUrl(event.meetingUrl);
    if (!conference) continue;
    const signal = toConferenceSignal(event, conference);
    if (seen.has(signal.dedupeKey)) continue;
    seen.add(signal.dedupeKey);
    signals.push(signal);
  }

  signals.sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
  );

  return signals.map(({ dedupeKey: _dedupeKey, ...signal }) => signal);
}

export async function fetchTodayGoogleCalendarFetched(
  now = new Date(),
): Promise<FetchedSignal[]> {
  const events = await fetchTodayCalendarEvents(now);
  const signals: FetchedSignal[] = [];
  const seen = new Set<string>();

  for (const event of events) {
    if (!event.meetingUrl) continue;
    const conference = classifyConferenceUrl(event.meetingUrl);
    if (!conference) continue;
    const signal = toConferenceSignal(event, conference);
    if (seen.has(signal.dedupeKey)) continue;
    seen.add(signal.dedupeKey);
    signals.push(signal);
  }

  signals.sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
  );
  return signals;
}

/** Safe app-level error for API responses — never forward Google payloads. */
export function calendarErrorResponse(err: unknown): {
  status: 401 | 403 | 429 | 502;
  error: string;
} {
  const message = err instanceof Error ? err.message : "GOOGLE_CALENDAR_UNAVAILABLE";
  if (message === "GOOGLE_CALENDAR_NOT_CONNECTED" || message === "GOOGLE_CALENDAR_RECONNECT_REQUIRED") {
    return { status: 401, error: "Google Calendar is not connected. Reconnect to continue." };
  }
  if (message === "GOOGLE_CALENDAR_ACCESS_DENIED") {
    return { status: 403, error: "Google Calendar access was denied." };
  }
  if (message === "GOOGLE_CALENDAR_RATE_LIMITED") {
    return { status: 429, error: "Google Calendar rate limit reached. Try again later." };
  }
  if (message === "GOOGLE_CALENDAR_NOT_CONFIGURED") {
    return { status: 502, error: "Google Calendar is not configured on the server." };
  }
  return { status: 502, error: "Google Calendar is temporarily unavailable." };
}
