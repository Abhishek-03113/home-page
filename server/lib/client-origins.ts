/**
 * Parse CLIENT_URL into browser Origin values for CORS / OAuth redirects.
 * Accepts full origins (`https://app.example.com`) or bare hosts (`app.example.com`).
 * Bare hosts default to https unless they are localhost / 127.0.0.1.
 *
 * Always allows common local plain-http homepage origins, and mirrors each
 * https CLIENT_URL entry as http so a local http frontend can call the API.
 */

/** Local homepage origins always accepted for CORS (Docker / Vite defaults). */
const LOCAL_HTTP_ORIGINS = [
  "http://localhost:4811",
  "http://localhost:8080",
  "http://127.0.0.1:4811",
  "http://127.0.0.1:8080",
] as const;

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

/** Include the plain-http counterpart of an https origin. */
function withPlainHttpMirror(origin: string): string[] {
  try {
    const url = new URL(origin);
    if (url.protocol !== "https:") return [origin];
    url.protocol = "http:";
    return [origin, url.origin];
  } catch {
    return [origin];
  }
}

export function parseClientOrigins(raw = process.env.CLIENT_URL ?? "http://localhost:8080"): string[] {
  const fromEnv = raw
    .split(",")
    .map((part) => normalizeOrigin(part))
    .filter((origin): origin is string => Boolean(origin));

  const expanded = (fromEnv.length > 0 ? fromEnv : ["http://localhost:8080"]).flatMap(
    withPlainHttpMirror,
  );

  return [...new Set([...expanded, ...LOCAL_HTTP_ORIGINS])];
}

/** First CLIENT_URL entry as a full origin (used for OAuth return redirects). */
export function primaryClientOrigin(): string {
  const fromEnv = (process.env.CLIENT_URL ?? "http://localhost:8080")
    .split(",")
    .map((part) => normalizeOrigin(part))
    .filter((origin): origin is string => Boolean(origin));
  return fromEnv[0] ?? "http://localhost:8080";
}
