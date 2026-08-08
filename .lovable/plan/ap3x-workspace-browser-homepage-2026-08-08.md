# AP3X Workspace — browser homepage

Build the "Liquid slate v7" direction as the app's home page: a full-bleed wallpaper with a three-zone glass layout — left utility rail (clock, calendar, favorites), center focus space (spotlight search), right signal feed.

## What gets built

**Left rail (single unified glass panel)**
- Live clock: large light-weight time, day + date, timezone caption in wide-tracked uppercase.
- Compact month calendar: today highlighted, prev/next month navigation, header links out to Google Calendar.
- "Station Hub" favorites: 3-column grid of rounded tiles showing real favicons (Google s2 favicon service with a lettered fallback), scrollable when it overflows, plus a dashed "+" tile to add one.
- Bottom status chip ("Active Session") kept as in the direction.

**Center**
- Small floating dot badge at top, spotlight search in the center-lower area, three uppercase quick-nav labels below.
- Search: detects URLs vs queries, opens in the current tab, Cmd/Ctrl+K focuses it, Esc blurs.

**Right rail**
- "Signal Feed" glass panel with a live pulse dot and mock items (timestamp • source, headline, meta counters).
- Small circular profile avatar in the panel corner (per the sketch), rendered by a pluggable widget slot.

**Settings**
- Lightweight sheet/dialog to manage favorites (add/remove/reorder), pick the wallpaper (built-in image or custom URL), choose the search engine, and toggle feed widgets.
- Everything persists to localStorage; the page works with zero configuration and zero network.

## Architecture

Modular so widgets can be added later without touching the shell:

```text
src/components/{shell,clock,calendar,favorites,search,wallpaper,updates}/
src/providers/feeds/      -> FeedProvider interface + mock provider (HN provider later)
src/providers/wallpaper/  -> static/local/custom-url providers
src/widgets/registry.ts   -> HomepageWidget[] rendered into left/right slots
src/state/settings.ts     -> typed settings store + localStorage hydration
src/lib/{storage,api}.ts  -> storage helpers, replaceable API layer (VITE_API_URL, no-ops when unset)
```

Feed data goes through `FeedProvider.fetch()`; v1 ships a mock provider so the UI never depends on a backend.

## Technical notes

- The project is TanStack Start (React 19 + Vite 7 + Tailwind v4), not a bare Vite SPA, so the page is `src/routes/index.tsx` and design tokens go in `src/styles.css` under `@theme inline` — no `tailwind.config.js`.
- Clock/calendar/localStorage reads happen after hydration to avoid SSR mismatches.
- Glass is applied selectively: rails and the search capsule only; the hero stays open so the wallpaper dominates.
- Wallpaper: one generated dark cinematic image shipped as an app asset, with custom-URL override in settings.
- Inter via a `<link>` in `__root.tsx`; emerald accent, zinc base, 2.5rem radii, inset highlight shadows carried over from the direction.
- Head metadata set on the index route (title/description/og/twitter).

## Deployment

- `Dockerfile`: multi-stage — install deps, `vite build`, then run the built Nitro server output on a slim Node image, `PORT` configurable.
- `.dockerignore` and a `docker-compose.yml` with the `homepage` service and a commented optional `api` service.
- README section: local dev (`npm install && npm run dev`), Docker build/run, and env vars (`VITE_API_URL`, `VITE_DEFAULT_SEARCH_ENGINE`, `VITE_WALLPAPER_PROVIDER`) — all optional.

## Out of scope for v1

Real Hacker News/RSS fetching, Google Calendar OAuth, auth/accounts, plugin marketplace. Each has an interface stub so it can be added later without reworking the UI.
