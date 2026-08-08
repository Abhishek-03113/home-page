import wallpaperAsset from "@/assets/ap3x-wallpaper.jpg.asset.json";

export type WallpaperSource = { id: string; label: string; url: string };

export const builtInWallpapers: WallpaperSource[] = [
  { id: "slate", label: "Liquid Slate", url: wallpaperAsset.url },
];

const envProvider = import.meta.env["VITE_WALLPAPER_PROVIDER"] as string | undefined;

export function resolveWallpaper(customUrl: string | null): string {
  if (customUrl && customUrl.trim().length > 0) return customUrl.trim();
  if (envProvider && envProvider.startsWith("http")) return envProvider;
  return builtInWallpapers[0].url;
}