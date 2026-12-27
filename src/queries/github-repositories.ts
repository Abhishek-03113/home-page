import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { readList, writeList } from "@/lib/storage";
import { signalsQueryKey } from "@/queries/signals";

export type GithubRepository = {
  id: string;
  /** `owner/name` of a public repository. */
  name: string;
  enabled: boolean;
};

export const MAX_REPOSITORIES = 4;
export const githubRepositoriesQueryKey = ["github-repositories"] as const;

const KEY = "github-repositories";

export function readRepositories(): GithubRepository[] {
  return readList<GithubRepository>(KEY, []);
}

export function saveRepositories(repositories: GithubRepository[]) {
  writeList(KEY, repositories);
}

export function useGithubRepositories() {
  return useQuery({
    queryKey: githubRepositoriesQueryKey,
    queryFn: readRepositories,
    networkMode: "always",
  });
}

function parseName(input: string): string {
  const name = input
    .trim()
    .replace(/^(https?:\/\/)?github\.com\//i, "")
    .replace(/(\.git)?\/?$/, "");
  if (!/^[\w.-]+\/[\w.-]+$/.test(name)) throw new Error("Use the form owner/repository");
  return name;
}

export function useGithubRepositoryMutations() {
  const queryClient = useQueryClient();

  const options = {
    networkMode: "always" as const,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: githubRepositoriesQueryKey });
      void queryClient.invalidateQueries({ queryKey: signalsQueryKey });
    },
    onError: (err: unknown) =>
      toast.error(err instanceof Error ? err.message : "Could not save the watchlist"),
  };

  const create = useMutation({
    mutationFn: async (input: { name: string }) => {
      const name = parseName(input.name);
      const list = readRepositories();
      if (list.length >= MAX_REPOSITORIES) throw new Error("The watchlist is full");
      if (list.some((r) => r.name.toLowerCase() === name.toLowerCase())) {
        throw new Error("That repository is already on the watchlist");
      }
      saveRepositories([...list, { id: crypto.randomUUID(), name, enabled: true }]);
    },
    ...options,
  });

  const update = useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: { enabled?: boolean } }) =>
      saveRepositories(readRepositories().map((r) => (r.id === id ? { ...r, ...patch } : r))),
    ...options,
  });

  const remove = useMutation({
    mutationFn: async (id: string) =>
      saveRepositories(readRepositories().filter((r) => r.id !== id)),
    ...options,
  });

  return { create, update, remove };
}
