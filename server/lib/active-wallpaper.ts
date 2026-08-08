import { db } from "../db/client.ts";

const ACTIVE_WALLPAPER_KEY = "active_wallpaper_id";

/** Returns the server-selected wallpaper id, or null for the built-in default. */
export function getActiveWallpaperId(): string | null {
  const row = db
    .prepare(`SELECT value FROM meta WHERE key = ?`)
    .get(ACTIVE_WALLPAPER_KEY) as { value: string } | undefined;
  const value = row?.value?.trim();
  if (!value) return null;

  const exists = db.prepare(`SELECT 1 AS ok FROM wallpapers WHERE id = ?`).get(value) as
    | { ok: number }
    | undefined;
  if (!exists) {
    clearActiveWallpaperId();
    return null;
  }
  return value;
}

export function setActiveWallpaperId(id: string | null) {
  if (!id) {
    clearActiveWallpaperId();
    return;
  }

  const exists = db.prepare(`SELECT 1 AS ok FROM wallpapers WHERE id = ?`).get(id) as
    | { ok: number }
    | undefined;
  if (!exists) {
    throw new Error("Wallpaper not found");
  }

  db.prepare(
    `INSERT INTO meta (key, value) VALUES (@key, @value)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
  ).run({ key: ACTIVE_WALLPAPER_KEY, value: id });
}

export function clearActiveWallpaperId() {
  db.prepare(`DELETE FROM meta WHERE key = ?`).run(ACTIVE_WALLPAPER_KEY);
}

/** If the deleted wallpaper was active, fall back to newest remaining or default. */
export function clearActiveIfMatches(id: string) {
  const current = getActiveWallpaperId();
  if (current !== id) return;

  const next = db
    .prepare(`SELECT id FROM wallpapers WHERE id != ? ORDER BY created_at DESC LIMIT 1`)
    .get(id) as { id: string } | undefined;

  if (next) setActiveWallpaperId(next.id);
  else clearActiveWallpaperId();
}
