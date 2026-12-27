import { useEffect, useState } from "react";
import { useWallpaperBlob } from "@/queries/wallpapers";
import { defaultWallpaperPath, useSettings } from "@/state/settings";

export function Wallpaper() {
  const { activeWallpaperId } = useSettings();
  const { data: blob } = useWallpaperBlob(activeWallpaperId);
  const [objectUrl, setObjectUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!blob) {
      setObjectUrl(null);
      return;
    }
    const url = URL.createObjectURL(blob);
    setObjectUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [blob]);

  const src = objectUrl ?? defaultWallpaperPath;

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
      />
      <div className="absolute inset-0 bg-gradient-to-tr from-background via-transparent to-accent/10" />
    </div>
  );
}
