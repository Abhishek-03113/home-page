import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiDelete, apiFetch, apiGet, apiPatch, apiPost } from "@/lib/api";
import { useSettings } from "@/state/settings";

export type FavoriteCategory = "work" | "social" | "media" | "productivity" | "reading";

export type Favorite = {
  id: string;
  title: string;
  url: string;
  category: FavoriteCategory;
  icon: string | null;
  hidden: boolean;
  position: number;
  createdAt?: string;
  updatedAt?: string;
};

export const favoritesQueryKey = ["favorites"] as const;

export function useFavorites() {
  const { useLocalApi } = useSettings();
  const apiTarget = useLocalApi ? "local" : "remote";
  return useQuery({
    queryKey: [...favoritesQueryKey, apiTarget] as const,
    queryFn: async () => {
      const data = await apiGet<Favorite[]>("/api/favorites");
      return data ?? [];
    },
    staleTime: 30_000,
  });
}

type CreateFavoriteInput = {
  title: string;
  url: string;
  category: FavoriteCategory;
  hidden?: boolean;
  position?: number;
};

type UpdateFavoriteInput = Partial<CreateFavoriteInput> & { hidden?: boolean };

export function useFavoriteMutations() {
  const queryClient = useQueryClient();

  const invalidate = () => queryClient.invalidateQueries({ queryKey: favoritesQueryKey });

  const optimistic = <T>(updater: (prev: Favorite[]) => Favorite[], rollback?: Favorite[]) => {
    const previous = queryClient.getQueryData<Favorite[]>(favoritesQueryKey) ?? [];
    queryClient.setQueryData<Favorite[]>(favoritesQueryKey, updater(previous));
    return () => {
      if (rollback) queryClient.setQueryData(favoritesQueryKey, rollback);
      else queryClient.setQueryData(favoritesQueryKey, previous);
    };
  };

  const create = useMutation({
    mutationFn: (input: CreateFavoriteInput) => apiPost<Favorite>("/api/favorites", input),
    onMutate: async (input) => {
      const rollback = optimistic((prev) => [
        ...prev,
        {
          id: `temp-${crypto.randomUUID()}`,
          title: input.title,
          url: input.url,
          category: input.category,
          icon: null,
          hidden: input.hidden ?? false,
          position: input.position ?? prev.length,
        },
      ]);
      return { rollback };
    },
    onError: (_err, _input, ctx) => {
      ctx?.rollback();
      toast.error("Could not add favourite");
    },
    onSettled: invalidate,
  });

  const update = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: UpdateFavoriteInput }) =>
      apiPatch<Favorite>(`/api/favorites/${id}`, patch),
    onMutate: async ({ id, patch }) => {
      const rollback = optimistic((prev) =>
        prev.map((f) => (f.id === id ? { ...f, ...patch } : f)),
      );
      return { rollback };
    },
    onError: (_err, _input, ctx) => {
      ctx?.rollback();
      toast.error("Could not update favourite");
    },
    onSettled: invalidate,
  });

  const remove = useMutation({
    mutationFn: (id: string) => apiDelete(`/api/favorites/${id}`),
    onMutate: async (id) => {
      const rollback = optimistic((prev) => prev.filter((f) => f.id !== id));
      return { rollback };
    },
    onError: (_err, _input, ctx) => {
      ctx?.rollback();
      toast.error("Could not delete favourite");
    },
    onSettled: invalidate,
  });

  const reorder = useMutation({
    mutationFn: async (ordered: Favorite[]) => {
      await Promise.all(
        ordered.map((f, i) => apiPatch(`/api/favorites/${f.id}`, { position: i })),
      );
    },
    onMutate: async (ordered) => {
      const rollback = optimistic(() => ordered);
      return { rollback };
    },
    onError: (_err, _input, ctx) => {
      ctx?.rollback();
      toast.error("Could not reorder favourites");
    },
    onSettled: invalidate,
  });

  return { create, update, remove, reorder };
}

/** Fetch favourites directly (for one-time migration). */
export async function fetchFavorites(): Promise<Favorite[]> {
  return apiFetch<Favorite[]>("/api/favorites");
}
