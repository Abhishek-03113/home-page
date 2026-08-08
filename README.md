# AP3X Workspace

A lightweight, local-first browser homepage: clock, calendar, favourite sites,
spotlight search and a pluggable signal feed on a liquid-glass surface.
It works with no backend and no configuration.

## Build with Lovable

Open your project in the [Lovable editor](https://lovable.dev) and keep building.

- **Ship faster**: describe what you want and Lovable handles the code.
- **Stay in sync**: connect the project to GitHub and every change made in Lovable is committed straight to your repository.
- **Full ownership**: this code is yours. Push to your repository and your changes sync back into Lovable, ready for your next prompt.

## Local Setup

### Option 1 — Docker (recommended)

Requires Docker and Docker Compose.

```sh
cp .env.example .env
make up
```

| Service | URL |
| --- | --- |
| Homepage | http://localhost:37811 |
| API (via proxy) | http://localhost:37810 |

```sh
make down       # stop all containers
make restart    # rebuild images and restart
make rebuild    # no-cache rebuild and restart
```

### Option 2 — Local dev (no Docker)

Requires Node.js 18+.

```sh
npm i
npm run install:server
cp .env.example .env
cp server/.env.example server/.env

# Terminal A — homepage
npm run dev

# Terminal B — companion API
npm run dev:server
```

| Service | URL |
| --- | --- |
| Homepage | http://localhost:8080 |
| API | http://localhost:8787 |

## Built with

- TanStack Start
- TypeScript
- React
- Tailwind CSS
- Hono + SQLite (optional companion API)

## Configuration (all optional)

Copy `.env.example` to `.env` before Docker or local API use.

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | API listen port inside Docker |
| `CLIENT_URL` | `http://localhost:37811` | CORS origin for the API |
| `VITE_API_URL` | `http://localhost:37810` | Companion API base URL (homepage build) |
| `VITE_DEFAULT_SEARCH_ENGINE` | `google` | `google`, `duckduckgo`, `bing`, `brave` |

User settings (favourites, wallpaper, search engine, widgets) are stored in
`localStorage` and never leave the browser.

The default wallpaper is the local file at `public/assets/ap3x-wallpaper.png`.
Custom wallpapers are uploaded in settings and stored as data URLs in
`localStorage` — no remote image fetch.

## Extending

- Widgets are registered in `src/widgets/registry.tsx` and rendered into the
  left/right rails — add one without touching the shell.
- Feeds implement `FeedProvider` in `src/providers/feeds/types.ts`.
- Wallpaper resolution is local-first in `src/providers/wallpaper/`.
- Companion API lives in `server/` (Hono + SQLite); see `server/README.md`.
