import Database from "better-sqlite3";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DB_PATH = process.env.DB_PATH ?? path.resolve(__dirname, "../../data/ap3x.db");

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

export const db = new Database(DB_PATH);

db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");
db.pragma("busy_timeout = 5000");

/** Flush WAL into the main DB file so restarts/rebinds keep rows durable. */
export function checkpointAndCloseDb() {
  try {
    db.pragma("wal_checkpoint(TRUNCATE)");
  } catch (err) {
    console.error("[db] checkpoint failed:", err instanceof Error ? err.message : err);
  }
  try {
    db.close();
  } catch {
    /* already closed */
  }
}