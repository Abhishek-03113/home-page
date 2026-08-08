import { Hono } from "hono";
import { getSchemaVersion } from "../db/migrate.ts";

export const healthRouter = new Hono();

healthRouter.get("/", (c) => {
  const version = getSchemaVersion();
  return c.json({
    ok: true,
    schemaVersion: version > 0 ? String(version) : null,
  });
});
