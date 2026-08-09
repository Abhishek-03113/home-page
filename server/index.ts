import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import "dotenv/config";
import { checkpointAndCloseDb } from "./db/client.ts";
import { runMigrations } from "./db/migrate.ts";
import { errorHandler } from "./middleware/error.ts";
import { healthRouter } from "./routes/health.ts";
import { favoritesRouter } from "./routes/favorites.ts";
import { wallpaperAssetsRouter, wallpapersRouter } from "./routes/wallpapers.ts";
import { faviconAssetsRouter, faviconRouter } from "./routes/favicon.ts";
import { signalSourcesRouter, signalsRouter } from "./routes/signals.ts";
import { githubRepositoriesRouter } from "./routes/github.ts";
import { calendarRouter } from "./routes/calendar.ts";
import { registerSignalConnector } from "./signals/registry.ts";
import { githubConnector } from "./signals/connectors/github.ts";
import { googleCalendarConnector } from "./signals/connectors/google-calendar.ts";
import { hackerNewsConnector } from "./signals/connectors/hacker-news.ts";
import { refreshDueSources } from "./signals/engine.ts";

const cloudMode =
  process.env.CLOUD_MODE === "1" || process.env.CLOUD_MODE?.toLowerCase() === "true";

runMigrations();

if (!cloudMode) {
  registerSignalConnector(githubConnector);
  registerSignalConnector(googleCalendarConnector);
}
registerSignalConnector(hackerNewsConnector);

function parseClientOrigins(): string[] {
  const raw = process.env.CLIENT_URL ?? "http://localhost:8080";
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

const clientOrigins = parseClientOrigins();

const app = new Hono();

app.use("*", logger());
app.use(
  "*",
  cors({
    origin: (origin) => {
      if (!origin) return clientOrigins[0] ?? "*";
      return clientOrigins.includes(origin) ? origin : null;
    },
  }),
);
app.use("*", errorHandler);

app.get("/", (c) =>
  c.json({
    message: "AP3X API",
    cloudMode,
    features: cloudMode
      ? ["favorites", "hacker_news", "wallpapers", "favicon"]
      : ["favorites", "hacker_news", "wallpapers", "favicon", "github", "google_calendar"],
  }),
);
app.route("/health", healthRouter);
app.route("/api/favorites", favoritesRouter);
app.route("/api/wallpapers", wallpapersRouter);
app.route("/api/favicon", faviconRouter);
app.route("/api/assets/wallpapers", wallpaperAssetsRouter);
app.route("/api/assets/favicons", faviconAssetsRouter);
app.route("/api/signals", signalsRouter);
app.route("/api/signal-sources", signalSourcesRouter);

if (!cloudMode) {
  app.route("/api/github/repositories", githubRepositoriesRouter);
  app.route("/api/calendar", calendarRouter);
}

const PORT = Number(process.env.PORT ?? 8787);

const server = serve({ fetch: app.fetch, port: PORT }, () => {
  console.log(
    `AP3X API running on http://localhost:${PORT}${cloudMode ? " (CLOUD_MODE)" : ""}`,
  );

  // Initial refresh, then poll due sources about once a minute.
  void refreshDueSources();
  setInterval(() => {
    void refreshDueSources();
  }, 60_000);
});

function shutdown(signal: string) {
  console.log(`[server] ${signal} received, closing SQLite…`);
  checkpointAndCloseDb();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 2_000).unref();
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
