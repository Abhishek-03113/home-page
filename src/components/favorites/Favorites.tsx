import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { getApiBase, isLocalApiHost, pingApiHealth } from "@/lib/api";
import { useFavorites } from "@/queries/favorites";
import { groupFavoritesByCategory, useSettings, visibleFavorites } from "@/state/settings";
import { FaviconTile } from "./FaviconTile";

export function Favorites({ onManage }: { onManage: () => void }) {
  const settings = useSettings();
  const { data: favorites = [], isLoading, isError, isFetching } = useFavorites();
  const visible = visibleFavorites(favorites);
  const groups = groupFavoritesByCategory(visible);
  const [sessionLabel, setSessionLabel] = useState("Checking…");

  useEffect(() => {
    let cancelled = false;
    const base = getApiBase();
    const target = isLocalApiHost(base) ? "Local" : "Remote";

    void pingApiHealth().then((health) => {
      if (cancelled) return;
      if (!health?.ok) {
        setSessionLabel(`${target} · Unreachable`);
        return;
      }
      const mode = health.cloudMode ? "cloud" : "full";
      setSessionLabel(`${target} · Operational (${mode})`);
    });

    return () => {
      cancelled = true;
    };
  }, [settings.useLocalApi, settings.localApiUrl]);

  return (
    <div className="ap3x-favorites-hub flex min-h-0 flex-1 flex-col px-5 pb-5 sm:px-6 sm:pb-6">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
          Station Hub
        </h3>
        <button
          onClick={onManage}
          className="text-[10px] text-muted-foreground/80 transition-colors hover:text-foreground"
        >
          Manage
        </button>
      </div>

      <div className="ap3x-scroll -mr-2 min-h-0 flex-1 overflow-y-auto pr-2">
        {isLoading ? (
          <p className="text-xs text-muted-foreground/60">Loading favourites…</p>
        ) : isError ? (
          <p className="text-xs text-muted-foreground/60">Could not load favourites from the API.</p>
        ) : (
          <div className="ap3x-favorites-grid">
            {groups.map((group) => (
              <section key={group.category} className="contents">
                <h4 className="ap3x-fav-category text-[9px] font-semibold uppercase tracking-[0.18em] text-muted-foreground/70">
                  {group.label}
                </h4>
                {group.items.map((f) => (
                  <FaviconTile key={f.id} favorite={f} />
                ))}
              </section>
            ))}

            <button
              onClick={onManage}
              aria-label="Add favorite"
              className="ap3x-fav-tile ap3x-fav-add"
            >
              <span className="ap3x-fav-icon-wrap">
                <Plus className="size-[38%] text-muted-foreground" />
              </span>
              <span className="ap3x-fav-label">Add</span>
            </button>
          </div>
        )}
      </div>

      <div className="mt-4 rounded-2xl border border-accent/10 bg-accent/5 p-3">
        <p className="mb-1 text-[9px] font-bold uppercase tracking-widest text-accent/80">
          Active Session
        </p>
        <p className="text-[11px] font-medium text-muted-foreground">
          {isFetching && !isLoading ? `${sessionLabel} · syncing` : sessionLabel}
        </p>
      </div>
    </div>
  );
}
