/**
 * Parse CLIENT_URL into browser Origin values for CORS / OAuth redirects.
 * Accepts full origins (`https://app.example.com`) or bare hosts (`app.example.com`).
 * Bare hosts default to https unless they are localhost / 127.0.0.1.
 */

function normalizeOrigin(raw: string): string | null {
  const trimmed = raw.trim().replace(/\/$/, "");
  if (!trimmed) return null;

  try {
    if (/^[a-zA-Z][a-zA-Z\d+.-]*:\/\//.test(trimmed)) {
      return new URL(trimmed).origin;
    }
    const host = trimmed.split("/")[0] ?? trimmed;
    const isLocal =
      host === "localhost" ||
      host.startsWith("localhost:") ||
      host === "127.0.0.1" ||
      host.startsWith("127.0.0.1:") ||
      host === "[::1]" ||
      host.startsWith("[::1]:");
    return new URL(`${isLocal ? "http" : "https"}://${host}`).origin;
  } catch {
    return null;
  }
}

export function parseClientOrigins(raw = process.env.CLIENT_URL ?? "http://localhost:8080"): string[] {
  const origins = raw
    .split(",")
    .map((part) => normalizeOrigin(part))
    .filter((origin): origin is string => Boolean(origin));

  return origins.length > 0 ? [...new Set(origins)] : ["http://localhost:8080"];
}

/** First CLIENT_URL entry as a full origin (used for OAuth return redirects). */
export function primaryClientOrigin(): string {
  return parseClientOrigins()[0] ?? "http://localhost:8080";
}
