import type { QueryClient } from "@tanstack/react-query";
import { calendarStatusQueryKey } from "@/queries/calendar";
import { favoritesQueryKey } from "@/queries/favorites";
import { githubRepositoriesQueryKey } from "@/queries/github-repositories";
import { signalsQueryKey } from "@/queries/signals";
import { activeWallpaperQueryKey, wallpapersQueryKey } from "@/queries/wallpapers";

/** Invalidate everything that depends on the API base URL after switching local/remote. */
export async function invalidateApiDependentQueries(queryClient: QueryClient) {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: favoritesQueryKey }),
    queryClient.invalidateQueries({ queryKey: signalsQueryKey }),
    queryClient.invalidateQueries({ queryKey: calendarStatusQueryKey }),
    queryClient.invalidateQueries({ queryKey: githubRepositoriesQueryKey }),
    queryClient.invalidateQueries({ queryKey: wallpapersQueryKey }),
    queryClient.invalidateQueries({ queryKey: activeWallpaperQueryKey }),
    queryClient.invalidateQueries({ queryKey: ["favicon"] }),
  ]);
}
