import { useSyncExternalStore } from "react";
import { readJSON, writeJSON } from "@/lib/storage";

export type Favorite = { id: string; title: string; url: string };

export type SearchEngineId = "google" | "duckduckgo" | "bing" | "brave";

export type Settings = {
  favorites: Favorite[];
  wallpaperUrl: string | null;
  searchEngine: SearchEngineId;
  widgets: Record<string, boolean>;
  profileName: string;
  profileAvatarUrl: string | null;
};

const envEngine = import.meta.env["VITE_DEFAULT_SEARCH_ENGINE"] as SearchEngineId | undefined;

export const defaultSettings: Settings = {
  favorites: [
    { id: "gh", title: "GitHub", url: "https://github.com" },
    { id: "hn", title: "Hacker News", url: "https://news.ycombinator.com" },
    { id: "so", title: "Stack Overflow", url: "https://stackoverflow.com" },
    { id: "yt", title: "YouTube", url: "https://youtube.com" },
    { id: "rd", title: "Reddit", url: "https://reddit.com" },
    { id: "mdn", title: "MDN", url: "https://developer.mozilla.org" },
  ],
  wallpaperUrl: null,
  searchEngine: envEngine ?? "google",
  widgets: { clock: true, calendar: true, favorites: true, profile: true, feed: true },
  profileName: "AP3X",
  profileAvatarUrl: null,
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

/** Called once after hydration so server and first client render match. */
export function hydrateSettings() {
  if (hydrated) return;
  hydrated = true;
  const stored = readJSON<Settings>(KEY, defaultSettings);
  state = { ...defaultSettings, ...stored, widgets: { ...defaultSettings.widgets, ...stored.widgets } };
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