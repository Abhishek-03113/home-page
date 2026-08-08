const GENERIC_MAX_DIMENSION = 16;

const faviconCache = new Map<string, string>();

function parseHostname(url: string): string | null {
  try {
    return new URL(url).hostname;
  } catch {
    return null;
  }
}

/** Hostname variants: exact host, without www, and registrable root for subdomains. */
function hostVariants(hostname: string): string[] {
  const variants = [hostname];
  const withoutWww = hostname.replace(/^www\./i, "");
  if (withoutWww !== hostname) variants.push(withoutWww);

  const parts = withoutWww.split(".");
  if (parts.length > 2) {
    const root = parts.slice(-2).join(".");
    if (root !== withoutWww) variants.push(root);
  }

  return [...new Set(variants)];
}

function candidatesForHost(host: string): string[] {
  return [
    `https://icons.duckduckgo.com/ip3/${host}.ico`,
    `https://icon.horse/icon/${host}`,
    `https://favicon.yandex.net/favicon/v2/${host}?size=120`,
    `https://${host}/apple-touch-icon.png`,
    `https://${host}/apple-touch-icon-precomposed.png`,
    `https://${host}/favicon.svg`,
    `https://${host}/favicon.ico`,
  ];
}

/** Ordered favicon URLs to try for a favorite link (cached hits are omitted). */
export function getFaviconCandidates(url: string): string[] {
  const hostname = parseHostname(url);
  if (!hostname) return [];

  const cached = faviconCache.get(url);
  if (cached) return [cached];

  const seen = new Set<string>();
  const candidates: string[] = [];

  for (const host of hostVariants(hostname)) {
    for (const candidate of candidatesForHost(host)) {
      if (!seen.has(candidate)) {
        seen.add(candidate);
        candidates.push(candidate);
      }
    }
  }

  return candidates;
}

export function rememberFavicon(url: string, src: string) {
  faviconCache.set(url, src);
}

export function isLikelyGenericFavicon(img: HTMLImageElement) {
  const { naturalWidth, naturalHeight } = img;
  if (!naturalWidth || !naturalHeight) return false;
  return naturalWidth <= GENERIC_MAX_DIMENSION && naturalHeight <= GENERIC_MAX_DIMENSION;
}
