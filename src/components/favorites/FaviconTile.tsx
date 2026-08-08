import { useMemo, useState, type SyntheticEvent } from "react";
import { EyeOff, MoreVertical, Trash2 } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  getFaviconCandidates,
  isLikelyGenericFavicon,
  rememberFavicon,
} from "@/lib/favicon";
import { deleteFavorite, hideFavorite, type Favorite } from "@/state/settings";

function initials(fav: Favorite) {
  const words = fav.title.trim().split(/\s+/);
  if (words.length > 1) return (words[0]![0]! + words[1]![0]!).toUpperCase();
  return fav.title.slice(0, 2).toUpperCase();
}

export function FaviconTile({ favorite }: { favorite: Favorite }) {
  const candidates = useMemo(() => getFaviconCandidates(favorite.url), [favorite.url]);
  const [index, setIndex] = useState(0);
  const [failed, setFailed] = useState(false);

  const src = candidates[index];

  const tryNext = () => {
    if (index + 1 < candidates.length) {
      setIndex((i) => i + 1);
      return;
    }
    setFailed(true);
  };

  const handleLoad = (event: SyntheticEvent<HTMLImageElement>) => {
    const img = event.currentTarget;
    if (isLikelyGenericFavicon(img)) {
      tryNext();
      return;
    }
    rememberFavicon(favorite.url, img.currentSrc || img.src);
  };

  return (
    <div className="ap3x-fav-tile-wrap">
      <a href={favorite.url} title={favorite.title} className="ap3x-fav-tile group">
        <span className="ap3x-fav-icon-wrap">
          {src && !failed ? (
            <img
              src={src}
              alt=""
              loading="lazy"
              onLoad={handleLoad}
              onError={tryNext}
              className="ap3x-fav-icon"
            />
          ) : (
            <span className="ap3x-fav-initials">{initials(favorite)}</span>
          )}
        </span>
        <span className="ap3x-fav-label">{favorite.title}</span>
      </a>

      <div className="ap3x-fav-actions">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label={`Actions for ${favorite.title}`}
              className="grid size-5 place-items-center rounded-md text-muted-foreground/60 transition-colors hover:bg-foreground/10 hover:text-muted-foreground"
              onClick={(e) => e.preventDefault()}
            >
              <MoreVertical className="size-3" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="min-w-[7rem] border-glass-border bg-background/90 backdrop-blur-xl"
          >
            <DropdownMenuItem
              className="gap-2 text-xs"
              onSelect={() => hideFavorite(favorite.id)}
            >
              <EyeOff className="size-3.5 opacity-60" />
              Hide
            </DropdownMenuItem>
            <DropdownMenuItem
              className="gap-2 text-xs text-destructive focus:text-destructive"
              onSelect={() => deleteFavorite(favorite.id)}
            >
              <Trash2 className="size-3.5 opacity-60" />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
