import { OAuth2Client } from "google-auth-library";
import {
  deleteGoogleCalendarCredentials,
  getRefreshToken,
  upsertRefreshToken,
} from "./google-calendar-credentials.ts";

export const GOOGLE_CALENDAR_SCOPE = "https://www.googleapis.com/auth/calendar.readonly";

const OAUTH_STATE_TTL_MS = 10 * 60 * 1000;

type PendingState = { createdAt: number };

/** In-memory CSRF state for the OAuth callback (single-process local server). */
const pendingStates = new Map<string, PendingState>();

function pruneExpiredStates(now = Date.now()) {
  for (const [state, entry] of pendingStates) {
    if (now - entry.createdAt > OAUTH_STATE_TTL_MS) pendingStates.delete(state);
  }
}

export function requireGoogleOAuthEnv(): {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
} {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  const redirectUri = process.env.GOOGLE_REDIRECT_URI?.trim();
  if (!clientId || !clientSecret || !redirectUri) {
    throw new Error("GOOGLE_CALENDAR_NOT_CONFIGURED");
  }
  return { clientId, clientSecret, redirectUri };
}

export function createOAuth2Client(): OAuth2Client {
  const { clientId, clientSecret, redirectUri } = requireGoogleOAuthEnv();
  return new OAuth2Client({
    clientId,
    clientSecret,
    redirectUri,
  });
}

export function createOAuthState(): string {
  pruneExpiredStates();
  const state = crypto.randomUUID();
  pendingStates.set(state, { createdAt: Date.now() });
  return state;
}

export function consumeOAuthState(state: string | undefined): boolean {
  if (!state) return false;
  pruneExpiredStates();
  const entry = pendingStates.get(state);
  if (!entry) return false;
  pendingStates.delete(state);
  return Date.now() - entry.createdAt <= OAUTH_STATE_TTL_MS;
}

export function buildGoogleAuthUrl(): string {
  const client = createOAuth2Client();
  const state = createOAuthState();
  return client.generateAuthUrl({
    access_type: "offline",
    include_granted_scopes: true,
    prompt: "consent",
    scope: GOOGLE_CALENDAR_SCOPE,
    state,
  });
}

function isInvalidGrant(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const anyErr = err as {
    code?: unknown;
    response?: { data?: { error?: unknown } };
    message?: unknown;
  };
  if (anyErr.code === 400 || anyErr.code === "invalid_grant") {
    const nested = anyErr.response?.data?.error;
    if (nested === "invalid_grant") return true;
  }
  if (typeof anyErr.message === "string" && /invalid_grant/i.test(anyErr.message)) {
    return true;
  }
  const nested = anyErr.response?.data?.error;
  return nested === "invalid_grant";
}

/** Exchange authorization code; persist refresh token only. */
export async function exchangeCodeAndStoreRefreshToken(code: string): Promise<void> {
  const client = createOAuth2Client();
  try {
    const { tokens } = await client.getToken(code);
    const refreshToken = tokens.refresh_token?.trim();
    if (!refreshToken) {
      // Re-consent without a new refresh token — keep existing if present.
      if (getRefreshToken()) return;
      throw new Error("GOOGLE_CALENDAR_UNAVAILABLE");
    }
    upsertRefreshToken(refreshToken);
  } catch (err) {
    if (err instanceof Error && err.message.startsWith("GOOGLE_CALENDAR_")) throw err;
    throw new Error("GOOGLE_CALENDAR_UNAVAILABLE");
  }
}

/**
 * OAuth client with a valid access token (auto-refreshed from stored refresh token).
 * On invalid_grant, deletes the local credential and throws reconnect error.
 */
export async function getAuthorizedOAuthClient(): Promise<OAuth2Client> {
  requireGoogleOAuthEnv();
  const refreshToken = getRefreshToken();
  if (!refreshToken) throw new Error("GOOGLE_CALENDAR_NOT_CONNECTED");

  const client = createOAuth2Client();
  client.setCredentials({ refresh_token: refreshToken });

  try {
    const accessToken = await client.getAccessToken();
    if (!accessToken.token) throw new Error("GOOGLE_CALENDAR_UNAVAILABLE");

    const credentials = client.credentials;
    if (
      credentials.refresh_token &&
      credentials.refresh_token.trim() &&
      credentials.refresh_token !== refreshToken
    ) {
      upsertRefreshToken(credentials.refresh_token);
    }
    return client;
  } catch (err) {
    if (err instanceof Error && err.message.startsWith("GOOGLE_CALENDAR_")) throw err;
    if (isInvalidGrant(err)) {
      deleteGoogleCalendarCredentials();
      throw new Error("GOOGLE_CALENDAR_RECONNECT_REQUIRED");
    }
    throw new Error("GOOGLE_CALENDAR_UNAVAILABLE");
  }
}

export function clientRedirectUrl(status: "connected" | "error", reason?: string): string {
  const raw = process.env.CLIENT_URL ?? "http://localhost:8080";
  const base = raw.split(",")[0]?.trim().replace(/\/$/, "") || "http://localhost:8080";
  const url = new URL(base);
  url.searchParams.set("calendar", status);
  if (reason) url.searchParams.set("reason", reason);
  return url.toString();
}
