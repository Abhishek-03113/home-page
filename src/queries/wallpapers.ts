import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiDelete, apiGet, apiUpload, apiUrl } from "@/lib/api";
import { defaultWallpaperPath } from "@/state/settings";

export type WallpaperMeta = {
  id: string;
  filename: string;
  contentType: string;
  size: number;
  url: string;
  createdAt: string;
  updatedAt: string;
};

export const wallpapersQueryKey = ["wallpapers"] as const;

export const MAX_WALLPAPER_BYTES = 5 * 1024 * 1024;

export function validateWallpaperFile(file: File): void {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please choose an image file.");
  }
  if (file.size > MAX_WALLPAPER_BYTES) {
    throw new Error("Wallpaper must be 5 MB or smaller.");
  }
}

export function wallpaperAssetUrl(id: string): string {
  return apiUrl(`/api/assets/wallpapers/${id}`);
}

export function resolveWallpaperSrc(activeWallpaperId: string | null): string {
  if (activeWallpaperId) return wallpaperAssetUrl(activeWallpaperId);
  return defaultWallpaperPath;
}

export function useWallpapers() {
  return useQuery({
    queryKey: wallpapersQueryKey,
    queryFn: async () => {
      const data = await apiGet<WallpaperMeta[]>("/api/wallpapers");
      return data ?? [];
    },
    staleTime: 60_000,
  });
}

export function useWallpaperMutations() {
  const queryClient = useQueryClient();

  const upload = useMutation({
    mutationFn: (file: File) => {
      validateWallpaperFile(file);
      return apiUpload<WallpaperMeta>("/api/wallpapers", file);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: wallpapersQueryKey });
    },
    onError: () => toast.error("Could not upload wallpaper"),
  });

  const remove = useMutation({
    mutationFn: (id: string) => apiDelete(`/api/wallpapers/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: wallpapersQueryKey });
    },
    onError: () => toast.error("Could not delete wallpaper"),
  });

  return { upload, remove };
}

/** Upload a data-URL wallpaper during client migration. */
export async function uploadDataUrlWallpaper(dataUrl: string): Promise<WallpaperMeta> {
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  const file = new File([blob], "wallpaper.png", { type: blob.type || "image/png" });
  validateWallpaperFile(file);
  return apiUpload<WallpaperMeta>("/api/wallpapers", file);
}
