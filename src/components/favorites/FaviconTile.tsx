import { useState } from "react";
import type { Favorite } from "@/state/settings";

function initials(fav: Favorite) {
  const words = fav.title.trim().split(/\s+/);
  if (words.length > 1) return (words[0]![0]! + words[1]![0]!).toUpperCase();
  return fav.title.slice(0, 2).toUpperCase();
}

function faviconUrl(url: string) {
  try {
    const host = new URL(url).hostname;
    return `https://www.google.com/s2/favicons?domain=${host}&sz=64`;
  } catch {
    return null;
  }
}

export function FaviconTile({ favorite }: { favorite: Favorite }) {
  const [failed, setFailed] = useState(false);
  const src = faviconUrl(favorite.url);

  return (
    <a
      href={favorite.url}
      title={favorite.title}
      className="group flex aspect-square items-center justify-center rounded-2xl border border-glass-border bg-glass transition-all duration-300 hover:border-foreground/20 hover:bg-foreground/10"
    >
      {src && !failed ? (
        <img
          src={src}
          alt=""
          width={32}
          height={32}
          loading="lazy"
          onError={() => setFailed(true)}
          className="size-8 rounded-lg opacity-80 transition-opacity group-hover:opacity-100"
        />
      ) : (
        <span className="grid size-8 place-items-center rounded-lg bg-foreground/10 text-[11px] font-bold text-muted-foreground transition-colors group-hover:text-foreground">
          {initials(favorite)}
        </span>
      )}
    </a>
  );
}