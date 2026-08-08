import { Hono } from "hono";
import { db } from "../db/client.ts";

export const healthRouter = new Hono();

healthRouter.get("/", (c) => {
  const row = db.prepare(`SELECT value FROM meta WHERE key = 'schema_version'`).get() as
    | { value: string }
    | undefined;

  return c.json({
    ok: true,
    schemaVersion: row?.value ?? null,
  });
});
