import { Hono } from "hono";
import { getSchemaVersion } from "../db/migrate.ts";

export const healthRouter = new Hono();

const cloudMode =
  process.env.CLOUD_MODE === "1" || process.env.CLOUD_MODE?.toLowerCase() === "true";

healthRouter.get("/", (c) => {
  const version = getSchemaVersion();
  return c.json({
    ok: true,
    schemaVersion: version > 0 ? String(version) : null,
    cloudMode,
    features: cloudMode
      ? ["favorites", "hacker_news", "wallpapers", "favicon"]
      : ["favorites", "hacker_news", "wallpapers", "favicon", "github", "google_calendar"],
  });
});
