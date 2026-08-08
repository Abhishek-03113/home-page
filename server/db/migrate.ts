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
