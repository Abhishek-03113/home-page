import { useMemo, useState, type SyntheticEvent } from "react";
import {
  getFaviconCandidates,
  isLikelyGenericFavicon,
  rememberFavicon,
} from "@/lib/favicon";
import type { Favorite } from "@/state/settings";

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
  );
}
