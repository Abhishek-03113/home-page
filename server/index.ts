import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import "dotenv/config";
import { runMigrations } from "./db/migrate.ts";
import { errorHandler } from "./middleware/error.ts";
import { healthRouter } from "./routes/health.ts";
import { favoritesRouter } from "./routes/favorites.ts";
import { wallpaperAssetsRouter, wallpapersRouter } from "./routes/wallpapers.ts";
import { faviconAssetsRouter, faviconRouter } from "./routes/favicon.ts";

runMigrations();

const app = new Hono();

app.use("*", logger());
app.use("*", cors({ origin: process.env.CLIENT_URL ?? "http://localhost:8080" }));
app.use("*", errorHandler);

app.get("/", (c) => c.json({ message: "AP3X API" }));
app.route("/health", healthRouter);
app.route("/api/favorites", favoritesRouter);
app.route("/api/wallpapers", wallpapersRouter);
app.route("/api/favicon", faviconRouter);
app.route("/api/assets/wallpapers", wallpaperAssetsRouter);
app.route("/api/assets/favicons", faviconAssetsRouter);

const PORT = Number(process.env.PORT ?? 8787);

serve({ fetch: app.fetch, port: PORT }, () => {
  console.log(`AP3X API running on http://localhost:${PORT}`);
});
