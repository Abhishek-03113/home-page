import { defaultWallpaperPath } from "@/state/settings";

/** Local-only wallpaper sources: built-in public asset or an in-browser data URL. */
export function isLocalWallpaper(url: string): boolean {
  if (url.startsWith("data:")) return true;
  // Same-origin path only — reject protocol-relative (`//cdn…`) and remote URLs.
  return url.startsWith("/") && !url.startsWith("//");
}

/**
 * Resolve wallpaper to a local source.
 * Priority: uploaded data URL / local path → built-in public asset.
 * Remote http(s) URLs are ignored.
 */
export function resolveWallpaper(customUrl: string | null): string {
  const trimmed = customUrl?.trim();
  if (trimmed && isLocalWallpaper(trimmed)) return trimmed;
  return defaultWallpaperPath;
}
