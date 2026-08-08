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

Default local port: **8787**. SQLite file: `../data/ap3x.db`.

In Docker, the API is reached via the nginx proxy at **http://localhost:4810**
(`make up` from the repo root).

## Env

| Variable | Default (local) | Purpose |
| --- | --- | --- |
| `PORT` | `8787` | Listen port (`3000` in Docker) |
| `CLIENT_URL` | `http://localhost:8080` | CORS origin |
| `DB_PATH` | `../data/ap3x.db` | SQLite file path |
| `GITHUB_TOKEN` | — | Server-only GitHub PAT |
| `GITHUB_ORGANIZATION` | — | Server-only GitHub org |

Repo watchlist is stored in SQLite (`github_repositories`) and managed via the API / Settings UI — not env vars.

Frontend wiring: set `VITE_API_URL` to the API base (Docker proxy: `http://localhost:4810`, local dev: leave empty to use Vite proxy to `:8787`, or set `http://localhost:8787`).
