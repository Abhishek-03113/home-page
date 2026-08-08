import { db } from "./client.ts";
import { defaultFavorites } from "../seed/default-favorites.ts";
import { ensureAssetDirs } from "../lib/paths.ts";

type Migration = { version: number; up: () => void };

const migrations: Migration[] = [
  {
    version: 1,
    up() {
      db.exec(`
        CREATE TABLE IF NOT EXISTS meta (
          key   TEXT PRIMARY KEY,
          value TEXT NOT NULL
        );
      `);
    },
  },
  {
    version: 2,
    up() {
      db.exec(`
        CREATE TABLE IF NOT EXISTS favorites (
          id         TEXT PRIMARY KEY,
          title      TEXT NOT NULL,
          url        TEXT NOT NULL,
          icon       TEXT,
          category   TEXT NOT NULL DEFAULT 'productivity',
          hidden     INTEGER NOT NULL DEFAULT 0,
          position   INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS wallpapers (
          id           TEXT PRIMARY KEY,
          filename     TEXT NOT NULL,
          content_type TEXT NOT NULL,
          size         INTEGER NOT NULL,
          path         TEXT NOT NULL,
          created_at   TEXT NOT NULL DEFAULT (datetime('now')),
          updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS favicons (
          id           TEXT PRIMARY KEY,
          domain       TEXT NOT NULL UNIQUE,
          source_url   TEXT NOT NULL,
          local_path   TEXT NOT NULL,
          content_type TEXT NOT NULL,
          created_at   TEXT NOT NULL DEFAULT (datetime('now')),
          updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE INDEX IF NOT EXISTS idx_favorites_position ON favorites(position);
        CREATE INDEX IF NOT EXISTS idx_favicons_domain ON favicons(domain);
      `);
    },
  },
  {
    version: 3,
    up() {
      const insert = db.prepare(`
        INSERT INTO favorites (id, title, url, category, hidden, position)
        VALUES (@id, @title, @url, @category, 0, @position)
        ON CONFLICT(id) DO NOTHING
      `);

      const seed = db.transaction(() => {
        for (const fav of defaultFavorites) {
          insert.run(fav);
        }
      });
      seed();
    },
  },
  {
    version: 4,
    up() {
      db.prepare(`DELETE FROM favorites WHERE id IN ('so', 'mdn')`).run();

      const upsert = db.prepare(`
        INSERT INTO favorites (id, title, url, category, hidden, position)
        VALUES (@id, @title, @url, @category, 0, @position)
        ON CONFLICT(id) DO UPDATE SET
          title = excluded.title,
          url = excluded.url,
          category = excluded.category,
          position = excluded.position,
          updated_at = datetime('now')
      `);

      const sync = db.transaction(() => {
        for (const fav of defaultFavorites) {
          upsert.run(fav);
        }
      });
      sync();
    },
  },
  {
    version: 5,
    up() {
      db.exec(`
        CREATE TABLE IF NOT EXISTS signal_sources (
          id               TEXT PRIMARY KEY,
          name             TEXT NOT NULL,
          type             TEXT NOT NULL,
          enabled          INTEGER NOT NULL DEFAULT 1,
          config           TEXT NOT NULL DEFAULT '{}',
          refresh_interval INTEGER NOT NULL DEFAULT 300,
          last_checked_at  TEXT,
          last_error       TEXT,
          created_at       TEXT NOT NULL DEFAULT (datetime('now')),
          updated_at       TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS signals (
          id          TEXT PRIMARY KEY,
          source_id   TEXT NOT NULL REFERENCES signal_sources(id) ON DELETE CASCADE,
          type        TEXT NOT NULL,
          title       TEXT NOT NULL,
          description TEXT,
          url         TEXT,
          severity    TEXT,
          timestamp   TEXT NOT NULL,
          metadata    TEXT NOT NULL DEFAULT '{}',
          dedupe_key  TEXT NOT NULL,
          created_at  TEXT NOT NULL DEFAULT (datetime('now')),
          UNIQUE(source_id, dedupe_key)
        );

        CREATE TABLE IF NOT EXISTS github_repositories (
          id         TEXT PRIMARY KEY,
          repo_name  TEXT NOT NULL UNIQUE,
          enabled    INTEGER NOT NULL DEFAULT 1,
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE INDEX IF NOT EXISTS idx_signals_timestamp ON signals(timestamp DESC);
        CREATE INDEX IF NOT EXISTS idx_signals_source ON signals(source_id);
      `);

      const insertSource = db.prepare(`
        INSERT INTO signal_sources (id, name, type, enabled, config, refresh_interval)
        VALUES (@id, @name, @type, 1, @config, @refresh_interval)
        ON CONFLICT(id) DO NOTHING
      `);

      insertSource.run({
        id: "github",
        name: "GitHub",
        type: "github",
        config: "{}",
        refresh_interval: 300,
      });
      insertSource.run({
        id: "hacker_news",
        name: "Hacker News",
        type: "hacker_news",
        config: "{}",
        refresh_interval: 300,
      });
    },
  },
  {
    version: 6,
    up() {
      db.prepare(
        `UPDATE signal_sources
         SET config = @config, last_checked_at = NULL, updated_at = datetime('now')
         WHERE id = 'hacker_news'`,
      ).run({ config: JSON.stringify({ limit: 50 }) });
    },
  },
  {
    version: 7,
    up() {
      // HN is live-fetched; drop any previously persisted stories and clear limit config.
      db.prepare(`DELETE FROM signals WHERE source_id = 'hacker_news'`).run();
      db.prepare(
        `UPDATE signal_sources
         SET config = '{}', last_checked_at = NULL, last_error = NULL, updated_at = datetime('now')
         WHERE id = 'hacker_news'`,
      ).run();
    },
  },
  {
    version: 8,
    up() {
      db.prepare(
        `INSERT INTO signal_sources (id, name, type, enabled, config, refresh_interval)
         VALUES (@id, @name, @type, 1, @config, @refresh_interval)
         ON CONFLICT(id) DO NOTHING`,
      ).run({
        id: "google_calendar",
        name: "Google Calendar",
        type: "google_calendar",
        config: "{}",
        refresh_interval: 300,
      });
    },
  },
  {
    version: 9,
    up() {
      // Persist active wallpaper selection server-side (was browser localStorage only).
      // Seed from the newest upload so existing custom wallpapers sync across browsers.
      const existing = db
        .prepare(`SELECT value FROM meta WHERE key = 'active_wallpaper_id'`)
        .get() as { value: string } | undefined;
      if (existing?.value?.trim()) return;

      const newest = db
        .prepare(`SELECT id FROM wallpapers ORDER BY created_at DESC LIMIT 1`)
        .get() as { id: string } | undefined;
      if (!newest) return;

      db.prepare(
        `INSERT INTO meta (key, value) VALUES ('active_wallpaper_id', @id)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      ).run({ id: newest.id });
    },
  },
  {
    version: 10,
    up() {
      // OAuth refresh token only — never store calendar events.
      db.exec(`
        CREATE TABLE IF NOT EXISTS google_calendar_credentials (
          id            INTEGER PRIMARY KEY,
          refresh_token TEXT NOT NULL,
          created_at    TEXT NOT NULL DEFAULT (datetime('now')),
          updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
        );
      `);
    },
  },
];

/** Safe on a brand-new database file — returns 0 before migration v1 runs. */
export function getSchemaVersion(): number {
  const metaTable = db
    .prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'meta'`)
    .get();
  if (!metaTable) return 0;

  const row = db.prepare(`SELECT value FROM meta WHERE key = 'schema_version'`).get() as
    | { value: string }
    | undefined;
  return row ? Number(row.value) || 0 : 0;
}

function setVersion(version: number) {
  db.prepare(
    `INSERT INTO meta (key, value) VALUES ('schema_version', @v)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
  ).run({ v: String(version) });
}

/** Idempotent versioned migrations. */
export function runMigrations() {
  ensureAssetDirs();

  const start = getSchemaVersion();
  for (const migration of migrations) {
    if (migration.version <= start) continue;

    const apply = db.transaction(() => {
      migration.up();
      setVersion(migration.version);
    });
    apply();
  }
}
