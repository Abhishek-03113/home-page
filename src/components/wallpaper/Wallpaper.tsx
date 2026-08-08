import { resolveWallpaper } from "@/providers/wallpaper";
import { useSettings } from "@/state/settings";

export function Wallpaper() {
  const { wallpaperUrl } = useSettings();
  const src = resolveWallpaper(wallpaperUrl);

  return (
    <div className="absolute inset-0 z-0">
      <img
        src={src}
        alt=""
        aria-hidden
        width={1524}
        height={1019}
        className="size-full scale-105 object-cover opacity-40"
      />
      <div className="absolute inset-0 bg-gradient-to-tr from-background via-transparent to-accent/10" />
    </div>
  );
}
