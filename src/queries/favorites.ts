import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { defaultFavorites } from "@/data/default-favorites";
import { readList, writeList } from "@/lib/storage";

export type FavoriteCategory = "work" | "social" | "media" | "productivity" | "reading";

export type Favorite = {
  id: string;
  title: string;
  url: string;
  category: FavoriteCategory;
  hidden: boolean;
  position: number;
};

export const favoritesQueryKey = ["favorites"] as const;

const KEY = "favorites";

export function readFavorites(): Favorite[] {
  return readList<Favorite>(KEY, defaultFavorites);
}

/** Array order is the display order; positions are rewritten to match. */
export function saveFavorites(favorites: Favorite[]) {
  writeList(
    KEY,
    favorites.map((f, position) => ({ ...f, position })),
  );
}

export function useFavorites() {
  // No staleTime: returning to this tab picks up edits made in another one.
  return useQuery({
    queryKey: favoritesQueryKey,
    queryFn: readFavorites,
    networkMode: "always",
  });
}

type CreateFavoriteInput = Pick<Favorite, "title" | "url" | "category">;
type UpdateFavoriteInput = Partial<CreateFavoriteInput> & { hidden?: boolean };

export function useFavoriteMutations() {
  const queryClient = useQueryClient();

  const options = (error: string) => ({
    networkMode: "always" as const,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: favoritesQueryKey }),
    onError: () => toast.error(error),
  });

  const create = useMutation({
    mutationFn: async (input: CreateFavoriteInput) => {
      const list = readFavorites();
      const id = crypto.randomUUID();
      saveFavorites([...list, { ...input, id, hidden: false, position: list.length }]);
    },
    ...options("Could not add favourite"),
  });

  const update = useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: UpdateFavoriteInput }) =>
      saveFavorites(readFavorites().map((f) => (f.id === id ? { ...f, ...patch } : f))),
    ...options("Could not update favourite"),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => saveFavorites(readFavorites().filter((f) => f.id !== id)),
    ...options("Could not delete favourite"),
  });

  const reorder = useMutation({
    mutationFn: async (ordered: Favorite[]) => saveFavorites(ordered),
    ...options("Could not reorder favourites"),
  });

  return { create, update, remove, reorder };
}
