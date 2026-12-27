import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { clearWallpapers, getWallpaper, saveWallpaper } from "@/lib/wallpaper-store";
import { updateSettings } from "@/state/settings";

export const MAX_WALLPAPER_BYTES = 5 * 1024 * 1024;

function validateWallpaperFile(file: File): void {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please choose an image file.");
  }
  if (file.size > MAX_WALLPAPER_BYTES) {
    throw new Error("Wallpaper must be 5 MB or smaller.");
  }
}

/** The stored image, or null when this browser has none under that id. */
export function useWallpaperBlob(id: string | null) {
  return useQuery({
    queryKey: ["wallpaper", id],
    queryFn: async () => (await getWallpaper(id!)) ?? null,
    enabled: id !== null,
    networkMode: "always",
    staleTime: Infinity,
  });
}

export function useWallpaperMutations() {
  const upload = useMutation({
    mutationFn: async (file: File) => {
      validateWallpaperFile(file);
      const id = crypto.randomUUID();
      await saveWallpaper(id, file);
      return id;
    },
    networkMode: "always",
    onSuccess: (id) => updateSettings({ activeWallpaperId: id }),
  });

  const reset = useMutation({
    mutationFn: clearWallpapers,
    networkMode: "always",
    onSuccess: () => updateSettings({ activeWallpaperId: null }),
    onError: () => toast.error("Could not reset wallpaper"),
  });

  return { upload, reset };
}
