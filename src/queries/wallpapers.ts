import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiDelete, apiGet, apiPut, apiUpload, apiUrl } from "@/lib/api";
import { defaultWallpaperPath, updateSettings } from "@/state/settings";

export type WallpaperMeta = {
  id: string;
  filename: string;
  contentType: string;
  size: number;
  url: string;
  createdAt: string;
  updatedAt: string;
};

export type ActiveWallpaper = {
  id: string | null;
};

export const wallpapersQueryKey = ["wallpapers"] as const;
export const activeWallpaperQueryKey = ["wallpapers", "active"] as const;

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

export async function fetchActiveWallpaperId(): Promise<string | null> {
  const data = await apiGet<ActiveWallpaper>("/api/wallpapers/active");
  return data?.id ?? null;
}

export async function setActiveWallpaperId(id: string | null): Promise<string | null> {
  const data = await apiPut<ActiveWallpaper>("/api/wallpapers/active", { id });
  return data.id;
}

/**
 * Hydrate local settings from the server active wallpaper.
 * If the server has none but this browser still has a local id, push it up once.
 */
export async function syncActiveWallpaperFromServer(
  localId: string | null,
): Promise<string | null> {
  const serverId = await fetchActiveWallpaperId();
  if (serverId) {
    updateSettings({ activeWallpaperId: serverId });
    return serverId;
  }

  if (localId) {
    try {
      const saved = await setActiveWallpaperId(localId);
      updateSettings({ activeWallpaperId: saved });
      return saved;
    } catch {
      updateSettings({ activeWallpaperId: null });
      return null;
    }
  }

  updateSettings({ activeWallpaperId: null });
  return null;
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

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: wallpapersQueryKey });
    await queryClient.invalidateQueries({ queryKey: activeWallpaperQueryKey });
  };

  const upload = useMutation({
    mutationFn: (file: File) => {
      validateWallpaperFile(file);
      return apiUpload<WallpaperMeta>("/api/wallpapers", file);
    },
    onSuccess: async (meta) => {
      updateSettings({ activeWallpaperId: meta.id });
      await invalidate();
    },
    onError: () => toast.error("Could not upload wallpaper"),
  });

  const setActive = useMutation({
    mutationFn: (id: string | null) => setActiveWallpaperId(id),
    onSuccess: async (id) => {
      updateSettings({ activeWallpaperId: id });
      await invalidate();
    },
    onError: () => toast.error("Could not update wallpaper"),
  });

  const remove = useMutation({
    mutationFn: (id: string) => apiDelete(`/api/wallpapers/${id}`),
    onSuccess: async () => {
      const activeId = await fetchActiveWallpaperId();
      updateSettings({ activeWallpaperId: activeId });
      await invalidate();
    },
    onError: () => toast.error("Could not delete wallpaper"),
  });

  return { upload, setActive, remove };
}

/** Upload a data-URL wallpaper during client migration. */
export async function uploadDataUrlWallpaper(dataUrl: string): Promise<WallpaperMeta> {
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  const file = new File([blob], "wallpaper.png", { type: blob.type || "image/png" });
  validateWallpaperFile(file);
  return apiUpload<WallpaperMeta>("/api/wallpapers", file);
}
