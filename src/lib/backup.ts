import { z } from "zod";
import { readFavorites, saveFavorites } from "@/queries/favorites";
import { readRepositories, saveRepositories } from "@/queries/github-repositories";

const favorite = z.object({
  id: z.string().min(1),
  title: z.string().min(1).max(200),
  // Links are rendered as hrefs, so refuse javascript: and friends.
  url: z
    .string()
    .url()
    .regex(/^https?:\/\//i),
  category: z.enum(["work", "social", "media", "productivity", "reading"]).catch("productivity"),
  hidden: z.boolean().default(false),
  position: z.number().default(0),
});
const repository = z.object({
  id: z.string().min(1),
  name: z.string().regex(/^[\w.-]+\/[\w.-]+$/),
  enabled: z.boolean(),
});
const backup = z.object({
  favorites: z.array(favorite),
  repositories: z.array(repository).max(4).optional(),
});

export function exportBackup() {
  const json = JSON.stringify(
    { favorites: readFavorites(), repositories: readRepositories() },
    null,
    2,
  );
  const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "ap3x-backup.json";
  link.click();
  URL.revokeObjectURL(url);
}

/**
 * Accepts an exported backup, or the bare list that the retired companion API
 * returned from `GET /api/favorites`. Replaces the current list.
 */
export async function importBackup(file: File): Promise<number> {
  let raw: unknown;
  try {
    raw = JSON.parse(await file.text());
  } catch {
    throw new Error("That file is not valid JSON.");
  }
  const parsed = backup.safeParse(Array.isArray(raw) ? { favorites: raw } : raw);
  if (!parsed.success) throw new Error("That file is not a homepage backup.");

  saveFavorites([...parsed.data.favorites].sort((a, b) => a.position - b.position));
  if (parsed.data.repositories) saveRepositories(parsed.data.repositories);
  return parsed.data.favorites.length;
}
