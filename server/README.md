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

Default local port: **8787**. SQLite file: `../data/ap3x.db`.

In Docker, the API is reached via the nginx proxy at **http://localhost:37810**
(`make up` from the repo root).

## Env

| Variable | Default (local) | Purpose |
| --- | --- | --- |
| `PORT` | `8787` | Listen port (`3000` in Docker) |
| `CLIENT_URL` | `http://localhost:8080` | CORS origin |
| `DB_PATH` | `../data/ap3x.db` | SQLite file path |

Frontend wiring (`VITE_API_URL`) is intentionally not connected yet.
