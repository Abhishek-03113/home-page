# AP3X API

Lightweight Hono + SQLite companion server for the workspace homepage.
The frontend stays usable without this service.

## Stack

- Hono on Node (`@hono/node-server`)
- SQLite via `better-sqlite3`
- Zod (ready for route validation)

## Setup

```sh
cd server
cp .env.example .env
npm install
npm run dev
```

| Endpoint | Purpose |
| --- | --- |
| `GET /` | Service identity |
| `GET /health` | Liveness + schema version |
| `GET /api/favorites` | List favourites |
| `POST /api/favorites` | Add favourite |
| `PATCH /api/favorites/:id` | Update favourite |
| `DELETE /api/favorites/:id` | Delete favourite |
| `GET /api/wallpapers` | List wallpapers |
| `GET /api/wallpapers/active` | Active wallpaper id (`null` = built-in default) |
| `PUT /api/wallpapers/active` | Set active wallpaper (`{ id }` or `{ id: null }`) |
| `POST /api/wallpapers` | Upload wallpaper (multipart; becomes active) |
| `GET /api/wallpapers/:id` | Wallpaper metadata |
| `DELETE /api/wallpapers/:id` | Delete wallpaper |
| `GET /api/assets/wallpapers/:id` | Serve wallpaper binary |
| `GET /api/favicon?url=` | Resolve + cache favicon |
| `GET /api/assets/favicons/:id` | Serve favicon binary |
| `GET /api/signals` | List normalized signals |
| `POST /api/signal-sources/:id/refresh` | Refresh a signal source |
| `GET /api/github/repositories` | List watched repo names |
| `POST /api/github/repositories` | Add repo (validates against org) |
| `PATCH /api/github/repositories/:id` | Enable/disable repo |
| `DELETE /api/github/repositories/:id` | Remove repo |
| `GET /api/calendar/google/connect` | Start Google Calendar OAuth |
| `GET /api/calendar/google/callback` | OAuth callback (stores refresh token) |
| `POST /api/calendar/google/disconnect` | Remove stored refresh token |
| `GET /api/calendar/status` | `{ connected: boolean }` |
| `GET /api/calendar/events` | Today's normalized calendar events |

Default local port: **8787**. SQLite file: `../data/ap3x.db`.

In Docker, the API is reached via the nginx proxy at **http://localhost:4810**
(`make up` from the repo root).

## Env

| Variable | Default (local) | Purpose |
| --- | --- | --- |
| `PORT` | `8787` | Listen port (`3000` in Docker) |
| `CLIENT_URL` | `http://localhost:8080` | CORS origin(s) + OAuth return URL (comma-separated allowlist OK) |
| `DB_PATH` | `../data/ap3x.db` | SQLite file path |
| `CLOUD_MODE` | unset | When `1`/`true`, expose only favourites + HN (+ wallpapers/favicon); skip GitHub/Calendar |
| `GITHUB_TOKEN` | — | Server-only GitHub PAT |
| `GITHUB_ORGANIZATION` | — | Server-only GitHub org |
| `GOOGLE_CLIENT_ID` | — | Server-only Google OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | — | Server-only Google OAuth client secret |
| `GOOGLE_REDIRECT_URI` | — | OAuth callback (must match Google Cloud) |

### Cloud mode (Render / split deploy)

Set `CLOUD_MODE=1` on the hosted API so GitHub and Google Calendar stay local-only.
Mount a persistent disk for `DB_PATH` / `DATA_PATH` so SQLite survives redeploys.
Point the client `VITE_API_URL` at this service; users can switch back to a local API from Settings for GitHub/Calendar.

Repo watchlist is stored in SQLite (`github_repositories`) and managed via the API / Settings UI — not env vars.

### Google Calendar (OAuth)

Uses Google OAuth 2.0 + Calendar API (read-only). No ICS secret address.

1. Create/select a Google Cloud project
2. Enable **Google Calendar API**
3. Configure OAuth consent (Internal for Workspace org apps)
4. Create a Web application OAuth client
5. Add authorized redirect URI:
   - Local: `http://localhost:8787/api/calendar/google/callback`
   - Docker proxy: `http://localhost:4810/api/calendar/google/callback`
6. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GOOGLE_REDIRECT_URI` in server env

Connect from **Settings → Calendar**. The server stores only the refresh token in SQLite (`google_calendar_credentials`). Access tokens refresh automatically. Calendar events are never persisted. Tokens are never returned to the browser.

Scope requested: `https://www.googleapis.com/auth/calendar.readonly`

Frontend wiring: set `VITE_API_URL` to the API base (Docker proxy: `http://localhost:4810`, local dev: leave empty to use Vite proxy to `:8787`, or set `http://localhost:8787`).
