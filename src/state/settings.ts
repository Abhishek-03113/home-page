import { useSyncExternalStore } from "react";
import { readJSON, writeJSON } from "@/lib/storage";

export type FavoriteCategory = "work" | "social" | "media" | "productivity" | "reading";

export type Favorite = {
  id: string;
  title: string;
  url: string;
  category: FavoriteCategory;
};

export type SearchEngineId = "google" | "duckduckgo" | "bing" | "brave";

export type PanelLayoutSettings = {
  leftPanelWidth: number;
  rightPanelWidth: number;
  leftPanelHidden: boolean;
  rightPanelHidden: boolean;
};

export type Settings = {
  favorites: Favorite[];
  wallpaperUrl: string | null;
  searchEngine: SearchEngineId;
  widgets: Record<string, boolean>;
  profileName: string;
  profileAvatarUrl: string | null;
  leftPanelWidth: number;
  rightPanelWidth: number;
  leftPanelHidden: boolean;
  rightPanelHidden: boolean;
  hiddenFavoriteIds: string[];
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

export const defaultSettings: Settings = {
  favorites: [
    { id: "gpt", title: "ChatGPT", url: "https://chatgpt.com", category: "work" },
    { id: "claude", title: "Claude", url: "https://claude.ai", category: "work" },
    { id: "gh", title: "GitHub", url: "https://github.com", category: "work" },
    { id: "so", title: "Stack Overflow", url: "https://stackoverflow.com", category: "work" },
    { id: "mdn", title: "MDN", url: "https://developer.mozilla.org", category: "work" },
    { id: "velocity", title: "Velocity", url: "https://velocity.app", category: "work" },
    { id: "wa", title: "WhatsApp", url: "https://web.whatsapp.com", category: "social" },
    { id: "ig", title: "Instagram", url: "https://instagram.com", category: "social" },
    { id: "li", title: "LinkedIn", url: "https://www.linkedin.com/feed/", category: "social" },
    { id: "x", title: "X", url: "https://x.com", category: "social" },
    { id: "yt", title: "YouTube", url: "https://youtube.com", category: "media" },
    { id: "nf", title: "Netflix", url: "https://www.netflix.com", category: "media" },
    { id: "lb", title: "Letterboxd", url: "https://letterboxd.com", category: "media" },
    { id: "gmail", title: "Gmail", url: "https://mail.google.com", category: "productivity" },
    { id: "hn", title: "Hacker News", url: "https://news.ycombinator.com", category: "reading" },
    { id: "rd", title: "Reddit", url: "https://reddit.com", category: "reading" },
  ],
  wallpaperUrl: null,
  searchEngine: envEngine ?? "google",
  widgets: { clock: true, calendar: true, favorites: true, profile: true, feed: true },
  profileName: "AP3X",
  profileAvatarUrl: defaultAvatarPath,
  leftPanelWidth: DEFAULT_PANEL_WIDTH,
  rightPanelWidth: DEFAULT_PANEL_WIDTH,
  leftPanelHidden: false,
  rightPanelHidden: false,
  hiddenFavoriteIds: [],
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

function normalizeFavoriteUrl(url: string) {
  return url.replace(/\/$/, "").toLowerCase();
}

function migrateFavorites(stored: Favorite[]): Favorite[] {
  const categoryByHost: Record<string, FavoriteCategory> = {
    "chatgpt.com": "work",
    "claude.ai": "work",
    "github.com": "work",
    "stackoverflow.com": "work",
    "developer.mozilla.org": "work",
    "velocity.app": "work",
    "web.whatsapp.com": "social",
    "whatsapp.com": "social",
    "instagram.com": "social",
    "linkedin.com": "social",
    "x.com": "social",
    "twitter.com": "social",
    "youtube.com": "media",
    "netflix.com": "media",
    "letterboxd.com": "media",
    "mail.google.com": "productivity",
    "news.ycombinator.com": "reading",
    "reddit.com": "reading",
  };

  const withCategories = stored.map((favorite) => {
    if (favorite.category) return favorite;
    try {
      const host = new URL(favorite.url).hostname.replace(/^www\./, "");
      return { ...favorite, category: categoryByHost[host] ?? "productivity" };
    } catch {
      return { ...favorite, category: "productivity" as FavoriteCategory };
    }
  });

  const seen = new Set(withCategories.map((f) => normalizeFavoriteUrl(f.url)));
  const merged = [...withCategories];

  for (const favorite of defaultSettings.favorites) {
    const key = normalizeFavoriteUrl(favorite.url);
    if (!seen.has(key)) {
      merged.push(favorite);
      seen.add(key);
    }
  }

  return merged;
}

function migrateWallpaperUrl(url: string | null): string | null {
  if (!url) return null;
  // Keep in-browser uploads; drop CDN, remote, and obsolete built-in paths.
  if (url.startsWith("data:")) return url;
  if (url.includes("/__l5e/assets-v1/") || url.includes("ap3x-wallpaper")) return null;
  if (url.startsWith("/") && !url.startsWith("//")) return url;
  // Remote http(s), protocol-relative, or anything else → local default.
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
  "leftPanelWidth" | "rightPanelWidth" | "leftPanelHidden" | "rightPanelHidden" | "hiddenFavoriteIds"
> {
  return {
    leftPanelWidth: clampPanelSetting(stored.leftPanelWidth, defaultSettings.leftPanelWidth),
    rightPanelWidth: clampPanelSetting(stored.rightPanelWidth, defaultSettings.rightPanelWidth),
    leftPanelHidden: stored.leftPanelHidden === true,
    rightPanelHidden: stored.rightPanelHidden === true,
    hiddenFavoriteIds: Array.isArray(stored.hiddenFavoriteIds)
      ? stored.hiddenFavoriteIds.filter((id): id is string => typeof id === "string")
      : [],
  };
}

/** Called once after hydration so server and first client render match. */
export function hydrateSettings() {
  if (hydrated) return;
  hydrated = true;
  const stored = readJSON<Settings>(KEY, defaultSettings);
  const wallpaperUrl = migrateWallpaperUrl(stored.wallpaperUrl ?? null);
  state = {
    ...defaultSettings,
    ...stored,
    wallpaperUrl,
    profileAvatarUrl: migrateAvatarUrl(stored.profileAvatarUrl ?? null),
    favorites: migrateFavorites(stored.favorites ?? defaultSettings.favorites),
    widgets: { ...defaultSettings.widgets, ...stored.widgets },
    ...migrateLayout(stored),
  };
  // Persist cleared remote wallpaper so localStorage stays local-first.
  if (wallpaperUrl !== (stored.wallpaperUrl ?? null)) {
    writeJSON(KEY, state);
  }
  emit();
}

export function updateSettings(patch: Partial<Settings>) {
  state = { ...state, ...patch };
  writeJSON(KEY, state);
  emit();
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

export function visibleFavorites(favorites: Favorite[], hiddenIds: string[]) {
  const hidden = new Set(hiddenIds);
  return favorites.filter((f) => !hidden.has(f.id));
}

export function hiddenFavorites(favorites: Favorite[], hiddenIds: string[]) {
  const hidden = new Set(hiddenIds);
  return favorites.filter((f) => hidden.has(f.id));
}

export function hideFavorite(id: string) {
  if (state.hiddenFavoriteIds.includes(id)) return;
  updateSettings({ hiddenFavoriteIds: [...state.hiddenFavoriteIds, id] });
}

export function showFavorite(id: string) {
  updateSettings({ hiddenFavoriteIds: state.hiddenFavoriteIds.filter((x) => x !== id) });
}

export function deleteFavorite(id: string) {
  updateSettings({
    favorites: state.favorites.filter((x) => x.id !== id),
    hiddenFavoriteIds: state.hiddenFavoriteIds.filter((x) => x !== id),
  });
}
