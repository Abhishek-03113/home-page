import { Hono } from "hono";
import {
  calendarErrorResponse,
  fetchTodayCalendarEvents,
} from "../lib/google-calendar-api.ts";
import {
  deleteGoogleCalendarCredentials,
  getGoogleCalendarCredentialMeta,
} from "../lib/google-calendar-credentials.ts";
import {
  buildGoogleAuthUrl,
  clientRedirectUrl,
  consumeOAuthState,
  exchangeCodeAndStoreRefreshToken,
  requireGoogleOAuthEnv,
} from "../lib/google-oauth.ts";

export const calendarRouter = new Hono();

calendarRouter.get("/google/connect", (c) => {
  try {
    requireGoogleOAuthEnv();
    const url = buildGoogleAuthUrl();
    return c.redirect(url, 302);
  } catch (err) {
    const mapped = calendarErrorResponse(err);
    return c.json({ error: mapped.error }, mapped.status);
  }
});

calendarRouter.get("/google/callback", async (c) => {
  const error = c.req.query("error");
  if (error) {
    return c.redirect(clientRedirectUrl("error", "cancelled"), 302);
  }

  const state = c.req.query("state");
  if (!consumeOAuthState(state)) {
    return c.redirect(clientRedirectUrl("error", "invalid_state"), 302);
  }

  const code = c.req.query("code")?.trim();
  if (!code) {
    return c.redirect(clientRedirectUrl("error", "missing_code"), 302);
  }

  try {
    await exchangeCodeAndStoreRefreshToken(code);
    return c.redirect(clientRedirectUrl("connected"), 302);
  } catch {
    return c.redirect(clientRedirectUrl("error", "exchange_failed"), 302);
  }
});

calendarRouter.post("/google/disconnect", (c) => {
  deleteGoogleCalendarCredentials();
  return c.json({ connected: false });
});

calendarRouter.get("/status", (c) => {
  const meta = getGoogleCalendarCredentialMeta();
  return c.json({ connected: meta.connected });
});

calendarRouter.get("/events", async (c) => {
  try {
    const events = await fetchTodayCalendarEvents();
    return c.json({ events });
  } catch (err) {
    const mapped = calendarErrorResponse(err);
    return c.json({ error: mapped.error, events: [] }, mapped.status);
  }
});
