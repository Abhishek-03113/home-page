import { useEffect, useState } from "react";
import { resolveWallpaperSrc } from "@/queries/wallpapers";
import { useSettings } from "@/state/settings";

export function Wallpaper() {
  const { activeWallpaperId } = useSettings();
  const [failed, setFailed] = useState(false);
  const src = failed ? "/assets/ap3x-wallpaper.png" : resolveWallpaperSrc(activeWallpaperId);

  useEffect(() => {
    setFailed(false);
  }, [activeWallpaperId]);

  return (
    <div className="absolute inset-0 z-0">
      <img
        key={src}
        src={src}
        alt=""
        aria-hidden
        width={1524}
        height={1019}
        decoding="async"
        fetchPriority="low"
        className="size-full scale-105 object-cover opacity-40"
        onError={() => {
          if (!failed) setFailed(true);
        }}
      />
      <div className="absolute inset-0 bg-gradient-to-tr from-background via-transparent to-accent/10" />
    </div>
  );
}
