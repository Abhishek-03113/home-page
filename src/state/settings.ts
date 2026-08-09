import { useSyncExternalStore } from "react";
import { readJSON, writeJSON } from "@/lib/storage";
import type { Favorite, FavoriteCategory } from "@/queries/favorites";

export type { Favorite, FavoriteCategory };

export type SearchEngineId = "google" | "duckduckgo" | "bing" | "brave";

export type Settings = {
  activeWallpaperId: string | null;
  searchEngine: SearchEngineId;
  widgets: Record<string, boolean>;
  profileName: string;
  profileAvatarUrl: string | null;
  leftPanelWidth: number;
  rightPanelWidth: number;
  leftPanelHidden: boolean;
  rightPanelHidden: boolean;
  /** When true, all API calls go to `localApiUrl` instead of `VITE_API_URL`. */
  useLocalApi: boolean;
  /** Local companion server origin (no trailing slash). */
  localApiUrl: string;
};

export const favoriteCategories: Record<FavoriteCategory, string> = {
  work: "Work / Development",
  social: "Social",
  media: "Media",
  productivity: "Productivity",
  reading: "Reading / Discovery",
};

export const favoriteCategoryOrder: FavoriteCategory[] = [
  "work",
  "social",
  "media",
  "productivity",
  "reading",
];

const envEngine = import.meta.env["VITE_DEFAULT_SEARCH_ENGINE"] as SearchEngineId | undefined;

export const defaultWallpaperPath = "/assets/ap3x-wallpaper.png";
export const defaultAvatarPath = "/assets/ap3x-logo.svg";

export const PANEL_MIN_WIDTH = 280;
export const PANEL_MAX_WIDTH = 500;
export const CENTER_MIN_WIDTH = 360;
export const DEFAULT_PANEL_WIDTH = 340;

export const DEFAULT_LOCAL_API_URL = "http://localhost:4810";

export const defaultSettings: Settings = {
  activeWallpaperId: null,
  searchEngine: envEngine ?? "google",
  widgets: { clock: true, calendar: true, favorites: true, profile: true, feed: true },
  profileName: "AP3X",
  profileAvatarUrl: defaultAvatarPath,
  leftPanelWidth: DEFAULT_PANEL_WIDTH,
  rightPanelWidth: DEFAULT_PANEL_WIDTH,
  leftPanelHidden: false,
  rightPanelHidden: false,
  useLocalApi: false,
  localApiUrl: DEFAULT_LOCAL_API_URL,
};

const KEY = "settings";

let state: Settings = defaultSettings;
let hydrated = false;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const getSnapshot = () => state;
const getServerSnapshot = () => defaultSettings;

function migrateActiveWallpaperId(stored: Partial<Settings & { wallpaperUrl?: string | null }>): string | null {
  if (stored.activeWallpaperId) return stored.activeWallpaperId;
  const legacy = stored.wallpaperUrl;
  if (!legacy) return null;
  const match = legacy.match(/\/api\/assets\/wallpapers\/([a-f0-9-]+)/i);
  if (match?.[1]) return match[1];
  return null;
}

function migrateAvatarUrl(url: string | null): string | null {
  if (!url) return defaultAvatarPath;
  if (url.startsWith("data:") || url.startsWith("/")) return url;
  return defaultAvatarPath;
}

function clampPanelSetting(value: unknown, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.round(Math.max(280, Math.min(500, value)));
}

function migrateLayout(stored: Partial<Settings>): Pick<
  Settings,
  "leftPanelWidth" | "rightPanelWidth" | "leftPanelHidden" | "rightPanelHidden"
> {
  return {
    leftPanelWidth: clampPanelSetting(stored.leftPanelWidth, defaultSettings.leftPanelWidth),
    rightPanelWidth: clampPanelSetting(stored.rightPanelWidth, defaultSettings.rightPanelWidth),
    leftPanelHidden: stored.leftPanelHidden === true,
    rightPanelHidden: stored.rightPanelHidden === true,
  };
}

/** Called once after hydration so server and first client render match. */
export function hydrateSettings() {
  if (hydrated) return;
  hydrated = true;
  const stored = readJSON<Settings & { wallpaperUrl?: string | null }>(KEY, defaultSettings);
  // HTTPS pages cannot call http://localhost (mixed content) — clear a stuck toggle.
  const securePageBlocksLocalApi =
    typeof window !== "undefined" && window.location.protocol === "https:";
  const useLocalApi = stored.useLocalApi === true && !securePageBlocksLocalApi;

  state = {
    ...defaultSettings,
    ...stored,
    activeWallpaperId: migrateActiveWallpaperId(stored),
    profileAvatarUrl: migrateAvatarUrl(stored.profileAvatarUrl ?? null),
    widgets: { ...defaultSettings.widgets, ...stored.widgets },
    useLocalApi,
    localApiUrl:
      typeof stored.localApiUrl === "string" && stored.localApiUrl.trim()
        ? stored.localApiUrl.trim().replace(/\/$/, "")
        : DEFAULT_LOCAL_API_URL,
    ...migrateLayout(stored),
  };

  if (stored.useLocalApi === true && !useLocalApi) {
    writeJSON(KEY, state);
  }
  emit();
}

export function updateSettings(patch: Partial<Settings>) {
  state = { ...state, ...patch };
  writeJSON(KEY, state);
  emit();
}

/** Current settings snapshot (usable outside React). */
export function getSettings(): Settings {
  return state;
}

export function useSettings(): Settings {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export const searchEngines: Record<SearchEngineId, { label: string; query: string }> = {
  google: { label: "Google", query: "https://www.google.com/search?q=" },
  duckduckgo: { label: "DuckDuckGo", query: "https://duckduckgo.com/?q=" },
  bing: { label: "Bing", query: "https://www.bing.com/search?q=" },
  brave: { label: "Brave", query: "https://search.brave.com/search?q=" },
};

export function groupFavoritesByCategory(favorites: Favorite[]) {
  return favoriteCategoryOrder
    .map((category) => ({
      category,
      label: favoriteCategories[category],
      items: favorites.filter((f) => f.category === category),
    }))
    .filter((group) => group.items.length > 0);
}

export function visibleFavorites(favorites: Favorite[]) {
  return favorites.filter((f) => !f.hidden);
}

export function hiddenFavorites(favorites: Favorite[]) {
  return favorites.filter((f) => f.hidden);
}
