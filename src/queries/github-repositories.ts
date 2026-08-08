import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api";
import { signalsQueryKey } from "@/queries/signals";

export type GithubRepository = {
  id: string;
  name: string;
  enabled: boolean;
  createdAt?: string;
  updatedAt?: string;
};

export const githubRepositoriesQueryKey = ["github-repositories"] as const;

export function useGithubRepositories() {
  return useQuery({
    queryKey: githubRepositoriesQueryKey,
    queryFn: async () => {
      const data = await apiGet<GithubRepository[]>("/api/github/repositories");
      return data ?? [];
    },
    staleTime: 30_000,
  });
}

export function useGithubRepositoryMutations() {
  const queryClient = useQueryClient();

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: githubRepositoriesQueryKey });
    await queryClient.invalidateQueries({ queryKey: signalsQueryKey });
  };

  const create = useMutation({
    mutationFn: (input: { name: string; enabled?: boolean }) =>
      apiPost<GithubRepository>("/api/github/repositories", input),
    onSuccess: async () => {
      await invalidate();
      void apiPost("/api/signal-sources/github/refresh", {}).catch(() => undefined);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Could not add repository");
    },
  });

  const update = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: { enabled?: boolean } }) =>
      apiPatch<GithubRepository>(`/api/github/repositories/${id}`, patch),
    onSuccess: async () => {
      await invalidate();
      void apiPost("/api/signal-sources/github/refresh", {}).catch(() => undefined);
    },
    onError: () => toast.error("Could not update repository"),
  });

  const remove = useMutation({
    mutationFn: (id: string) => apiDelete(`/api/github/repositories/${id}`),
    onSuccess: async () => {
      await invalidate();
      void apiPost("/api/signal-sources/github/refresh", {}).catch(() => undefined);
    },
    onError: () => toast.error("Could not remove repository"),
  });

  return { create, update, remove };
}
