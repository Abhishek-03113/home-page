/**
 * Thin, replaceable API layer. The homepage is local-first: when no API base
 * URL is configured every call resolves to `null` and callers fall back to
 * their local/mock provider.
 */
const BASE = (import.meta.env["VITE_API_URL"] as string | undefined)?.replace(/\/$/, "") ?? "";

export const hasApi = BASE.length > 0;

export async function apiGet<T>(path: string, init?: RequestInit): Promise<T | null> {
  if (!hasApi) return null;
  try {
    const res = await fetch(`${BASE}${path}`, { ...init, headers: { Accept: "application/json", ...init?.headers } });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}