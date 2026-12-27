# AP3X Workspace

A browser homepage with a clock, favourite sites, spotlight search and a signal
feed. It has no backend: everything you change is saved in the browser you
change it in.

## Run it

Requires Node.js 22+.

```sh
npm i
npm run dev      # http://localhost:8080
```

Or with Docker, on http://localhost:4811:

```sh
make up          # make down, make restart, make rebuild
```

`VITE_DEFAULT_SEARCH_ENGINE` in `.env` sets the initial search engine
(`google`, `duckduckgo`, `bing` or `brave`).

## Where data lives

| Data | Place |
| --- | --- |
| Settings, favourites, GitHub watchlist | `localStorage`, keys starting `ap3x:` |
| Uploaded wallpaper | IndexedDB, database `ap3x` |

Clearing site data deletes all of it, and nothing syncs between browsers.
**Settings → Backup** exports favourites and the watchlist to a JSON file and
imports them again.

The browser makes these requests itself:

- Hacker News stories, from the public Firebase API
- the latest commit and Actions status of watched public repositories, from the
  GitHub API. It is unauthenticated, so results are kept for 15 minutes to stay
  under the limit of 60 requests an hour
- each favourite's `/favicon.ico`, from the site itself

## Moving from the companion API

Older versions kept favourites in SQLite behind a server in `server/`. While that
server is still running, save its list and import the file in Settings → Backup:

```sh
curl http://localhost:4810/api/favorites > favorites.json
```

Google Calendar, deployment status and private GitHub repositories needed
secrets held on the server, so they are gone.

## Adding a widget

Register it in `src/widgets/registry.tsx`; the left and right rails render it
from there.
