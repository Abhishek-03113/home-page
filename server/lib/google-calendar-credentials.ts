import { db } from "../db/client.ts";

type CredentialRow = {
  id: number;
  refresh_token: string;
  created_at: string;
  updated_at: string;
};

/** Single-user local install — at most one credential row. Never log the token. */
export function getRefreshToken(): string | undefined {
  const row = db
    .prepare(`SELECT refresh_token FROM google_calendar_credentials ORDER BY id ASC LIMIT 1`)
    .get() as { refresh_token: string } | undefined;
  const token = row?.refresh_token?.trim();
  return token || undefined;
}

export function hasGoogleCalendarCredentials(): boolean {
  return Boolean(getRefreshToken());
}

export function upsertRefreshToken(refreshToken: string): void {
  const token = refreshToken.trim();
  if (!token) throw new Error("GOOGLE_CALENDAR_UNAVAILABLE");

  const existing = db
    .prepare(`SELECT id FROM google_calendar_credentials ORDER BY id ASC LIMIT 1`)
    .get() as { id: number } | undefined;

  if (existing) {
    db.prepare(
      `UPDATE google_calendar_credentials
       SET refresh_token = @refresh_token, updated_at = datetime('now')
       WHERE id = @id`,
    ).run({ id: existing.id, refresh_token: token });
    return;
  }

  db.prepare(
    `INSERT INTO google_calendar_credentials (refresh_token, created_at, updated_at)
     VALUES (@refresh_token, datetime('now'), datetime('now'))`,
  ).run({ refresh_token: token });
}

export function deleteGoogleCalendarCredentials(): void {
  db.prepare(`DELETE FROM google_calendar_credentials`).run();
}

/** Presence only — never returns the token. */
export function getGoogleCalendarCredentialMeta(): {
  connected: boolean;
  updatedAt?: string;
} {
  const row = db
    .prepare(
      `SELECT updated_at FROM google_calendar_credentials ORDER BY id ASC LIMIT 1`,
    )
    .get() as Pick<CredentialRow, "updated_at"> | undefined;
  if (!row) return { connected: false };
  return { connected: true, updatedAt: row.updated_at };
}
