# AP3X Workspace

A lightweight, local-first browser homepage: clock, calendar, favourite sites,
spotlight search and a pluggable signal feed on a liquid-glass surface.
It works with no backend and no configuration.

## Build with Lovable

Open your project in the [Lovable editor](https://lovable.dev) and keep building.

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: connect the project to GitHub and every change made in Lovable is committed straight to your repository.
- **Full ownership**: this code is yours. Push to your repository and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

## Built with

- TanStack Start
- TypeScript
- React
- Tailwind CSS

## Docker

```sh
docker build -t ap3x-workspace .
docker run -p 3000:3000 ap3x-workspace
# or
docker compose up --build
```

The container builds the app and serves it with a small Node server on `PORT`
(default `3000`).

## Configuration (all optional)

| Variable | Purpose |
| --- | --- |
| `VITE_API_URL` | Optional companion API for feeds. Unset = local mock data. |
| `VITE_DEFAULT_SEARCH_ENGINE` | `google` (default), `duckduckgo`, `bing`, `brave`. |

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
