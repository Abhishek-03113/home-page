import { hasApi } from "@/lib/api";
import { readJSON, writeJSON } from "@/lib/storage";
import { fetchFavorites } from "@/queries/favorites";
import {
  setActiveWallpaperId,
  uploadDataUrlWallpaper,
} from "@/queries/wallpapers";
import { apiPatch, apiPost } from "@/lib/api";

const MIGRATION_KEY = "persistence-migrated";
const SETTINGS_KEY = "settings";

type LegacyFavorite = {
  id: string;
  title: string;
  url: string;
  category: string;
};

type LegacySettings = {
  favorites?: LegacyFavorite[];
  hiddenFavoriteIds?: string[];
  wallpaperUrl?: string | null;
  activeWallpaperId?: string | null;
};

function normalizeUrl(url: string) {
  return url.replace(/\/$/, "").toLowerCase();
}

function extractWallpaperId(url: string | null | undefined): string | null {
  if (!url) return null;
  const match = url.match(/\/api\/assets\/wallpapers\/([a-f0-9-]+)/i);
  return match?.[1] ?? null;
}

/**
 * One-time migration from localStorage favourites/wallpaper to the server.
 * Safe to call on every hydrate — no-ops after the first successful run.
 */
export async function migrateClientPersistence(
  onWallpaperId: (id: string | null) => void,
): Promise<void> {
  if (!hasApi()) return;

  const flag = readJSON<{ done?: boolean }>(MIGRATION_KEY, {});
  if (flag.done) return;

  const legacy = readJSON<LegacySettings>(SETTINGS_KEY, {});

  try {
    const serverFavorites = await fetchFavorites();
    const serverUrls = new Set(serverFavorites.map((f) => normalizeUrl(f.url)));

    const localFavorites = legacy.favorites ?? [];
    const hiddenIds = new Set(legacy.hiddenFavoriteIds ?? []);

    for (const fav of localFavorites) {
      const key = normalizeUrl(fav.url);
      if (serverUrls.has(key)) {
        const existing = serverFavorites.find((s) => normalizeUrl(s.url) === key);
        if (existing && hiddenIds.has(fav.id) && !existing.hidden) {
          await apiPatch(`/api/favorites/${existing.id}`, { hidden: true });
        }
        continue;
      }

      const created = await apiPost<{ id: string }>("/api/favorites", {
        title: fav.title,
        url: fav.url,
        category: fav.category || "productivity",
        hidden: hiddenIds.has(fav.id),
      });

      serverUrls.add(key);
      if (hiddenIds.has(fav.id)) {
        await apiPatch(`/api/favorites/${created.id}`, { hidden: true });
      }
    }

    let activeId = legacy.activeWallpaperId ?? extractWallpaperId(legacy.wallpaperUrl);

    if (!activeId && legacy.wallpaperUrl?.startsWith("data:")) {
      const uploaded = await uploadDataUrlWallpaper(legacy.wallpaperUrl);
      activeId = uploaded.id;
    }

    if (activeId) {
      try {
        activeId = await setActiveWallpaperId(activeId);
      } catch {
        /* server may already have a different active wallpaper */
      }
      onWallpaperId(activeId);
    }

    const cleaned: LegacySettings = { ...legacy };
    delete cleaned.favorites;
    delete cleaned.hiddenFavoriteIds;
    delete cleaned.wallpaperUrl;
    cleaned.activeWallpaperId = activeId ?? null;
    writeJSON(SETTINGS_KEY, cleaned);

    writeJSON(MIGRATION_KEY, { done: true });
  } catch (err) {
    console.warn("Client persistence migration deferred:", err);
  }
}
