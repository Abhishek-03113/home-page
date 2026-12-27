import { useState } from "react";
import { EyeOff, MoreVertical, Trash2 } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useFavoriteMutations, type Favorite } from "@/queries/favorites";

function initials(fav: Favorite) {
  const words = fav.title.trim().split(/\s+/);
  if (words.length > 1) return (words[0]![0]! + words[1]![0]!).toUpperCase();
  return fav.title.slice(0, 2).toUpperCase();
}

function faviconUrl(pageUrl: string): string | null {
  try {
    return new URL("/favicon.ico", pageUrl).href;
  } catch {
    return null;
  }
}

export function FaviconTile({ favorite }: { favorite: Favorite }) {
  // Ask the site itself, not a third-party icon service that would see every favourite.
  const iconSrc = faviconUrl(favorite.url);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const { update, remove } = useFavoriteMutations();

  return (
    <div className="ap3x-fav-tile-wrap">
      <a href={favorite.url} title={favorite.title} className="ap3x-fav-tile group">
        <span className="ap3x-fav-icon-wrap">
          {iconSrc && iconSrc !== failedSrc ? (
            <img
              src={iconSrc}
              alt=""
              loading="lazy"
              referrerPolicy="no-referrer"
              className="ap3x-fav-icon"
              onError={() => setFailedSrc(iconSrc)}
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
              onSelect={() => update.mutate({ id: favorite.id, patch: { hidden: true } })}
            >
              <EyeOff className="size-3.5 opacity-60" />
              Hide
            </DropdownMenuItem>
            <DropdownMenuItem
              className="gap-2 text-xs text-destructive focus:text-destructive"
              onSelect={() => remove.mutate(favorite.id)}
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
