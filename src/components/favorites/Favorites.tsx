import { Plus } from "lucide-react";
import { useSettings } from "@/state/settings";
import { FaviconTile } from "./FaviconTile";

export function Favorites({ onManage }: { onManage: () => void }) {
  const { favorites } = useSettings();

  return (
    <div className="flex min-h-0 flex-1 flex-col px-8 pb-8">
      <div className="mb-6 flex items-center justify-between">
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
        <div className="grid grid-cols-3 gap-4">
          {favorites.map((f) => (
            <FaviconTile key={f.id} favorite={f} />
          ))}
          <button
            onClick={onManage}
            aria-label="Add favorite"
            className="grid aspect-square place-items-center rounded-2xl border border-dashed border-glass-border transition-all hover:bg-foreground/10"
          >
            <Plus className="size-4 text-muted-foreground" />
          </button>
        </div>
      </div>

      <div className="mt-6 rounded-2xl border border-accent/10 bg-accent/5 p-4">
        <p className="mb-1 text-[9px] font-bold uppercase tracking-widest text-accent/80">
          Active Session
        </p>
        <p className="text-xs font-medium text-muted-foreground">Local · Operational</p>
      </div>
    </div>
  );
}