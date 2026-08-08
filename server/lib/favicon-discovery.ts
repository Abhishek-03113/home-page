import fs from "fs";
import path from "path";
import { randomUUID } from "crypto";
import { assertSafeFetchUrl } from "./ssrf.ts";
import { FAVICONS_DIR, DEFAULT_LOCAL_FAVICON } from "./paths.ts";

const FETCH_TIMEOUT_MS = 8_000;
const MAX_HTML_BYTES = 512_000;
const MAX_ICON_BYTES = 256_000;
const MAX_REDIRECTS = 5;
const USER_AGENT = "Mozilla/5.0 (compatible; AP3XFavicon/1.0; +https://ap3x.local)";

const ALLOWED_ICON_TYPES = new Set([
  "image/x-icon",
  "image/vnd.microsoft.icon",
  "image/png",
  "image/svg+xml",
  "image/webp",
  "image/jpeg",
  "image/jpg",
  "image/gif",
]);

const REL_PRIORITY = ["icon", "shortcut icon", "apple-touch-icon", "apple-touch-icon-precomposed"];

function matchesRel(priority: string, rel: string): boolean {
  if (priority === "icon") {
    return rel === "icon" || rel.endsWith(" icon") || rel.startsWith("icon ");
  }
  return rel === priority;
}

function sniffImageType(buffer: Buffer): string | null {
  if (buffer.length >= 4 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    return "image/png";
  }
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }
  if (buffer.length >= 4 && buffer[0] === 0x47 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x38) {
    return "image/gif";
  }
  if (buffer.length >= 12 && buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP") {
    return "image/webp";
  }
  const head = buffer.toString("utf8", 0, Math.min(buffer.length, 256)).trimStart();
  if (head.startsWith("<svg") || head.startsWith("<?xml")) {
    return "image/svg+xml";
  }
  return null;
}

function isIconContentType(contentType: string, buffer: Buffer): boolean {
  const base = contentType.split(";")[0]!.trim().toLowerCase();
  if (ALLOWED_ICON_TYPES.has(base)) return true;
  if (base.includes("octet-stream") || base === "application/binary") {
    return sniffImageType(buffer) !== null;
  }
  return sniffImageType(buffer) !== null;
}

function extForType(contentType: string): string {
  if (contentType.includes("svg")) return ".svg";
  if (contentType.includes("png")) return ".png";
  if (contentType.includes("webp")) return ".webp";
  if (contentType.includes("jpeg") || contentType.includes("jpg")) return ".jpg";
  if (contentType.includes("gif")) return ".gif";
  return ".ico";
}

function normalizeContentType(contentType: string, buffer: Buffer): string {
  const base = contentType.split(";")[0]!.trim().toLowerCase();
  if (ALLOWED_ICON_TYPES.has(base)) return base;
  const sniffed = sniffImageType(buffer);
  return sniffed ?? base;
}

async function fetchWithLimits(
  url: string,
  maxBytes: number,
  accept?: string,
  allowLocalhost = false,
): Promise<{ buffer: Buffer; contentType: string; finalUrl: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    let current = await assertSafeFetchUrl(url, { allowLocalhost });
    let redirects = 0;

    while (true) {
      const res = await fetch(current.href, {
        signal: controller.signal,
        redirect: "manual",
        headers: {
          "User-Agent": USER_AGENT,
          ...(accept ? { Accept: accept } : {}),
        },
      });

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get("location");
        if (!location || redirects >= MAX_REDIRECTS) {
          throw new Error("Too many redirects");
        }
        redirects++;
        current = new URL(location, current);
        await assertSafeFetchUrl(current.href, { allowLocalhost });
        continue;
      }

      if (!res.ok) throw new Error(`Fetch failed: ${res.status}`);

      const contentType = (res.headers.get("content-type") ?? "application/octet-stream")
        .split(";")[0]!
        .trim()
        .toLowerCase();

      const reader = res.body?.getReader();
      if (!reader) throw new Error("Empty response");

      const chunks: Uint8Array[] = [];
      let total = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > maxBytes) throw new Error("Response too large");
        chunks.push(value);
      }

      return {
        buffer: Buffer.concat(chunks),
        contentType,
        finalUrl: current.href,
      };
    }
  } finally {
    clearTimeout(timer);
  }
}

function extractIconHrefs(html: string, baseUrl: URL): string[] {
  const links: { rel: string; href: string }[] = [];
  const linkRe = /<link\b[^>]*>/gi;
  let match: RegExpExecArray | null;

  while ((match = linkRe.exec(html)) !== null) {
    const tag = match[0];
    const rel = tag.match(/\brel=["']([^"']+)["']/i)?.[1]?.toLowerCase() ?? "";
    const href = tag.match(/\bhref=["']([^"']+)["']/i)?.[1];
    if (href) links.push({ rel, href });
  }

  const ordered: string[] = [];
  for (const rel of REL_PRIORITY) {
    for (const link of links) {
      if (matchesRel(rel, link.rel)) {
        try {
          ordered.push(new URL(link.href, baseUrl).href);
        } catch {
          /* skip invalid */
        }
      }
    }
  }

  try {
    ordered.push(new URL("/favicon.ico", baseUrl).href);
  } catch {
    /* skip */
  }

  return [...new Set(ordered)];
}

export type DiscoveredFavicon = {
  id: string;
  domain: string;
  sourceUrl: string;
  localPath: string;
  contentType: string;
  assetUrl: string;
};

async function fetchHtmlHead(
  url: string,
  allowLocalhost = false,
): Promise<{ html: string; finalUrl: string } | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    let current = await assertSafeFetchUrl(url, { allowLocalhost });
    let redirects = 0;

    while (true) {
      const res = await fetch(current.href, {
        signal: controller.signal,
        redirect: "manual",
        headers: {
          "User-Agent": USER_AGENT,
          Accept: "text/html,application/xhtml+xml",
        },
      });

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get("location");
        if (!location || redirects >= MAX_REDIRECTS) {
          return null;
        }
        redirects++;
        current = new URL(location, current);
        await assertSafeFetchUrl(current.href, { allowLocalhost });
        continue;
      }

      if (!res.ok) return null;

      const reader = res.body?.getReader();
      if (!reader) return null;

      const decoder = new TextDecoder();
      let html = "";
      let total = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > MAX_HTML_BYTES) break;
        html += decoder.decode(value, { stream: true });
        if (html.includes("</head>")) break;
      }

      return { html, finalUrl: current.href };
    }
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function googleFaviconV2Url(pageUrl: string): string {
  return `https://www.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=${encodeURIComponent(pageUrl)}&size=128`;
}

function googleFaviconUrl(domain: string): string {
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`;
}

function isGoogleHostname(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return host === "google.com" || host.endsWith(".google.com");
}

/** Marketing/login pages often point at generic Google branding — skip those. */
function shouldSkipCandidate(candidate: string, domain: string): boolean {
  if (candidate.includes("googleg_gradient")) return true;
  if (
    domain.endsWith(".google.com") &&
    domain !== "google.com" &&
    candidate.includes("google.com/favicon.ico")
  ) {
    return true;
  }
  return false;
}

export function isStaleFaviconSource(sourceUrl: string, domain: string): boolean {
  if (sourceUrl.includes("googleg_gradient")) return true;
  if (
    domain.endsWith(".google.com") &&
    domain !== "google.com" &&
    sourceUrl.includes("google.com/favicon.ico")
  ) {
    return true;
  }
  return false;
}

async function tryStoreCandidate(
  candidate: string,
  domain: string,
  allowLocalhost = false,
): Promise<DiscoveredFavicon | null> {
  try {
    const { buffer, contentType, finalUrl } = await fetchWithLimits(
      candidate,
      MAX_ICON_BYTES,
      "image/*,*/*",
      allowLocalhost,
    );

    if (!isIconContentType(contentType, buffer)) return null;

    const normalizedType = normalizeContentType(contentType, buffer);
    const id = randomUUID();
    const ext = extForType(normalizedType);
    const filename = `${id}${ext}`;
    const localPath = path.join(FAVICONS_DIR, filename);
    fs.writeFileSync(localPath, buffer);

    return {
      id,
      domain,
      sourceUrl: finalUrl,
      localPath: filename,
      contentType: normalizedType,
      assetUrl: `/api/assets/favicons/${id}`,
    };
  } catch {
    return null;
  }
}

export async function discoverAndStoreFavicon(pageUrl: string): Promise<DiscoveredFavicon> {
  const parsed = await assertSafeFetchUrl(pageUrl, { allowLocalhost: true });
  const domain = parsed.hostname.replace(/^www\./i, "").toLowerCase();
  const allowLocalhost =
    parsed.hostname === "localhost" ||
    parsed.hostname.endsWith(".localhost") ||
    isPrivateHostname(parsed.hostname);

  const candidates: string[] = [];

  if (isGoogleHostname(parsed.hostname)) {
    candidates.push(googleFaviconV2Url(parsed.href));
  }

  const head = await fetchHtmlHead(parsed.href, allowLocalhost);
  if (head) {
    candidates.push(...extractIconHrefs(head.html, new URL(head.finalUrl)));
  }

  try {
    candidates.push(new URL("/favicon.ico", parsed).href);
  } catch {
    /* skip */
  }

  candidates.push(googleFaviconV2Url(parsed.href));
  candidates.push(googleFaviconUrl(domain));

  const seen = new Set<string>();
  for (const candidate of candidates) {
    if (seen.has(candidate) || shouldSkipCandidate(candidate, domain)) continue;
    seen.add(candidate);

    const stored = await tryStoreCandidate(candidate, domain, allowLocalhost);
    if (stored) return stored;
  }

  if (allowLocalhost && fs.existsSync(DEFAULT_LOCAL_FAVICON)) {
    const buffer = fs.readFileSync(DEFAULT_LOCAL_FAVICON);
    const id = randomUUID();
    const filename = `${id}.svg`;
    fs.writeFileSync(path.join(FAVICONS_DIR, filename), buffer);
    return {
      id,
      domain,
      sourceUrl: DEFAULT_LOCAL_FAVICON,
      localPath: filename,
      contentType: "image/svg+xml",
      assetUrl: `/api/assets/favicons/${id}`,
    };
  }

  throw new Error("Could not resolve favicon");
}

function isPrivateHostname(hostname: string): boolean {
  if (hostname === "127.0.0.1") return true;
  if (hostname.startsWith("192.168.")) return true;
  if (hostname.startsWith("10.")) return true;
  const parts = hostname.split(".");
  if (parts[0] === "172" && parts[1] !== undefined) {
    const second = Number(parts[1]);
    return second >= 16 && second <= 31;
  }
  return false;
}
