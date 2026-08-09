/**
 * Thin API layer for the Hono companion server.
 * Base URL comes from VITE_API_URL, or from Settings when "Use local server" is on.
 * When no base URL is configured, read operations return null and
 * write operations throw — the homepage requires the API for persistence.
 */
import { getSettings } from "@/state/settings";

const REMOTE_BASE =
  (import.meta.env["VITE_API_URL"] as string | undefined)?.replace(/\/$/, "") ??
  (import.meta.env.DEV ? "" : "");

const DEFAULT_LOCAL_API_URL = "http://localhost:4810";

export function getRemoteApiBase(): string {
  return REMOTE_BASE;
}

export function getDefaultLocalApiUrl(): string {
  return DEFAULT_LOCAL_API_URL;
}

/** Default local API listen port (Docker nginx proxy). */
export const DEFAULT_LOCAL_API_PORT = 4810;

/** Common local API ports users can pick in Settings. */
export const LOCAL_API_PORT_PRESETS = [
  { port: 4810, label: "4810 · Docker proxy" },
  { port: 8787, label: "8787 · Direct server" },
] as const;

/** Parse a port from a local API origin; falls back to the default. */
export function getLocalApiPort(url = getDefaultLocalApiUrl()): number {
  try {
    const parsed = new URL(url);
    if (parsed.port) return Number(parsed.port);
    return parsed.protocol === "https:" ? 443 : 80;
  } catch {
    return DEFAULT_LOCAL_API_PORT;
  }
}

/** Build `http://localhost:<port>` (no trailing slash). */
export function localApiUrlFromPort(port: number): string {
  const safe =
    Number.isFinite(port) && port >= 1 && port <= 65535
      ? Math.trunc(port)
      : DEFAULT_LOCAL_API_PORT;
  return `http://localhost:${safe}`;
}

/** Resolved API origin (no trailing slash). Empty string = same-origin / Vite proxy. */
export function getApiBase(): string {
  const settings = getSettings();
  if (settings.useLocalApi) {
    const local = settings.localApiUrl.trim().replace(/\/$/, "");
    return local || DEFAULT_LOCAL_API_URL;
  }
  return REMOTE_BASE;
}

/** True when the resolved API base looks like a local companion server. */
export function isLocalApiHost(base = getApiBase()): boolean {
  if (!base) return import.meta.env.DEV;
  try {
    const host = new URL(base).hostname;
    return host === "localhost" || host === "127.0.0.1" || host === "::1";
  } catch {
    return false;
  }
}

/**
 * GitHub / Google Calendar are available when the user opted into the local
 * server override, or when the active API base is already localhost.
 */
export function localIntegrationsAvailable(): boolean {
  return getSettings().useLocalApi === true || isLocalApiHost();
}

export function isLocalApiEnabled(): boolean {
  return localIntegrationsAvailable();
}

export function hasApi(): boolean {
  const base = getApiBase();
  return base.length > 0 || import.meta.env.DEV;
}

export function apiUrl(path: string): string {
  if (!hasApi()) return path;
  return `${getApiBase()}${path}`;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function parseError(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { error?: string };
    return body.error ?? res.statusText;
  } catch {
    return res.statusText;
  }
}

export async function apiGet<T>(path: string, init?: RequestInit): Promise<T | null> {
  if (!hasApi()) return null;
  try {
    const res = await fetch(apiUrl(path), {
      ...init,
      headers: { Accept: "application/json", ...init?.headers },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  if (!hasApi()) throw new ApiError(0, "API not configured");
  const res = await fetch(apiUrl(path), {
    ...init,
    headers: { Accept: "application/json", ...init?.headers },
  });
  if (!res.ok) {
    throw new ApiError(res.status, await parseError(res));
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export async function apiPost<T>(path: string, body: unknown, init?: RequestInit): Promise<T> {
  return apiFetch<T>(path, {
    method: "POST",
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
    body: JSON.stringify(body),
  });
}

export async function apiPut<T>(path: string, body: unknown, init?: RequestInit): Promise<T> {
  return apiFetch<T>(path, {
    method: "PUT",
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
    body: JSON.stringify(body),
  });
}

export async function apiPatch<T>(path: string, body: unknown, init?: RequestInit): Promise<T> {
  return apiFetch<T>(path, {
    method: "PATCH",
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
    body: JSON.stringify(body),
  });
}

export async function apiDelete(path: string, init?: RequestInit): Promise<void> {
  await apiFetch<void>(path, { method: "DELETE", ...init });
}

export async function apiUpload<T>(path: string, file: File, init?: RequestInit): Promise<T> {
  if (!hasApi()) throw new ApiError(0, "API not configured");
  const form = new FormData();
  form.append("file", file);
  const res = await fetch(apiUrl(path), {
    method: "POST",
    ...init,
    body: form,
  });
  if (!res.ok) {
    throw new ApiError(res.status, await parseError(res));
  }
  return (await res.json()) as T;
}

export type HealthResponse = {
  ok: boolean;
  schemaVersion?: string | null;
  cloudMode?: boolean;
  features?: string[];
};

/** Ping the resolved API `/health` endpoint. */
export async function pingApiHealth(): Promise<HealthResponse | null> {
  if (!hasApi()) return null;
  try {
    const res = await fetch(apiUrl("/health"), {
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return null;
    return (await res.json()) as HealthResponse;
  } catch {
    return null;
  }
}
