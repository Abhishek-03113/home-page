# AP3X Workspace — Implementation Progress

## Step 1 — Settings model
- [x] Extend `Settings` with panel layout fields
- [x] Add `hiddenFavoriteIds`
- [x] Backwards-compatible hydration/migration
- [x] Helper functions (hide/show/delete favorite, visible favorites)

## Step 2 — Layout engine
- [x] Refactor homepage to state-driven CSS-variable grid
- [x] Support hidden panels without empty columns
- [x] Responsive constraints (min center width, panel min/max)

## Step 3 — Resize interaction
- [x] `useResizablePanel` hook
- [x] Subtle resize handles on panel edges
- [x] CSS-variable updates during drag, persist on release

## Step 4 — Panel controls
- [x] Hide/show controls integrated into panel chrome
- [x] Restore affordance when panel hidden
- [x] Persist visibility to settings

## Step 5 — Favourite actions
- [x] Hide + Delete contextual menu on tiles
- [x] Filter hidden favourites from grid
- [x] Restore hidden favourites in Manage UI

## Step 6 — Branding
- [x] Update A SVG (black bg, red letter)
- [x] Update favicon.svg
- [x] Remove Lovable favicon references (none found; `/favicon.svg` already used)

## Step 7 — Spotlight search
- [x] Refactor SpotlightSearch to overlay
- [x] Cmd/Ctrl+K, Escape, focus, Enter
- [x] Remove permanently visible search bar
- [x] Search favourites + URL/navigation

## Step 8 — Responsive validation
- [x] Test desktop / laptop / tablet widths (CSS breakpoints + viewport clamp)
- [x] Verify mobile stacking unchanged
- [x] TypeScript build passes

## Validation checklist
- [x] Panels resizable with persistence
- [x] Panels hide/show with persistence
- [x] Favourites hide vs delete distinct + recoverable
- [x] Branding updated
- [x] Spotlight overlay works
- [x] Signal Feed untouched (pre–signals integration)

---

# Signals Integration (`feat/signals-integration`)

## Phase 1 — Foundation
- [x] Migration: `signal_sources`, `signals`, `github_repositories`
- [x] Seed GitHub + Hacker News sources
- [x] Signal types + connector registry + engine (fetch → dedupe upsert → list)

## Phase 2 — Connectors
- [x] GitHub connector (env PAT/org, latest commit + Actions, normalize)
- [x] Repo watchlist in SQLite + Settings UI (max 4; org/token stay in env only)
- [x] Hacker News connector (top 10 stories, normalize)

## Phase 3 — API + refresh
- [x] `GET /api/signals`
- [x] `POST /api/signal-sources/:id/refresh`
- [x] `GET/POST/PATCH/DELETE /api/github/repositories` (name + enabled only)
- [x] In-process background scheduler (5 min default)
- [x] Env docs: `GITHUB_TOKEN`, `GITHUB_ORGANIZATION`

## Phase 4 — Client
- [x] TanStack Query `useSignals` / `useInfiniteSignals`
- [x] Wire `SignalFeed` to `/api/signals` (preserve liquid-glass UI)
- [x] Loading / empty / failure states without blocking homepage
- [x] Reader-friendly feed: source filters, HN Discuss + Read, infinite scroll
- [x] Paginated `GET /api/signals` (`limit`/`offset`/`hasMore`); HN live-fetched (not stored)
