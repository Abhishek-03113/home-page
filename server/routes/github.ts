import { Hono } from "hono";
import { z } from "zod";
import { db } from "../db/client.ts";
import { verifyGithubRepository } from "../lib/github.ts";

export const githubRepositoriesRouter = new Hono();

const MAX_WATCHED_REPOS = 4;

type GithubRepoRow = {
  id: string;
  repo_name: string;
  enabled: number;
  created_at: string;
  updated_at: string;
};

function toApi(row: GithubRepoRow) {
  return {
    id: row.id,
    name: row.repo_name,
    enabled: row.enabled === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const nameSchema = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .regex(/^[A-Za-z0-9_.-]+$/, "Invalid repository name");

githubRepositoriesRouter.get("/", (c) => {
  const rows = db
    .prepare(`SELECT * FROM github_repositories ORDER BY repo_name ASC`)
    .all() as GithubRepoRow[];
  return c.json(rows.map(toApi));
});

const createSchema = z.object({
  name: nameSchema,
  enabled: z.boolean().optional(),
});

githubRepositoriesRouter.post("/", async (c) => {
  const body = createSchema.safeParse(await c.req.json());
  if (!body.success) return c.json({ error: "Invalid request" }, 400);

  const count = db.prepare(`SELECT COUNT(*) AS n FROM github_repositories`).get() as {
    n: number;
  };
  if (count.n >= MAX_WATCHED_REPOS) {
    return c.json({ error: `Watchlist is limited to ${MAX_WATCHED_REPOS} repositories` }, 400);
  }

  const existing = db
    .prepare(`SELECT id FROM github_repositories WHERE repo_name = ?`)
    .get(body.data.name);
  if (existing) return c.json({ error: "Repository already configured" }, 409);

  let exists = false;
  try {
    exists = await verifyGithubRepository(body.data.name);
  } catch {
    return c.json({ error: "GitHub source unavailable" }, 502);
  }
  if (!exists) return c.json({ error: "Repository could not be configured" }, 404);

  const id = crypto.randomUUID();
  try {
    db.prepare(
      `INSERT INTO github_repositories (id, repo_name, enabled)
       VALUES (@id, @repo_name, @enabled)`,
    ).run({
      id,
      repo_name: body.data.name,
      enabled: body.data.enabled === false ? 0 : 1,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not save repository";
    console.error("[github/repositories] insert failed:", message);
    return c.json({ error: "Could not save repository" }, 500);
  }

  const row = db.prepare(`SELECT * FROM github_repositories WHERE id = ?`).get(id) as GithubRepoRow;
  if (!row) return c.json({ error: "Could not save repository" }, 500);
  return c.json(toApi(row), 201);
});
const patchSchema = z.object({
  enabled: z.boolean().optional(),
});

githubRepositoriesRouter.patch("/:id", async (c) => {
  const id = c.req.param("id");
  const existing = db.prepare(`SELECT * FROM github_repositories WHERE id = ?`).get(id) as
    | GithubRepoRow
    | undefined;
  if (!existing) return c.json({ error: "Not found" }, 404);

  const body = patchSchema.safeParse(await c.req.json());
  if (!body.success) return c.json({ error: "Invalid request" }, 400);

  const enabled =
    body.data.enabled !== undefined ? (body.data.enabled ? 1 : 0) : existing.enabled;

  db.prepare(
    `UPDATE github_repositories SET enabled = @enabled, updated_at = datetime('now') WHERE id = @id`,
  ).run({ id, enabled });

  const row = db.prepare(`SELECT * FROM github_repositories WHERE id = ?`).get(id) as GithubRepoRow;
  return c.json(toApi(row));
});

githubRepositoriesRouter.delete("/:id", (c) => {
  const id = c.req.param("id");
  const existing = db.prepare(`SELECT * FROM github_repositories WHERE id = ?`).get(id) as
    | GithubRepoRow
    | undefined;
  if (!existing) return c.json({ error: "Not found" }, 404);

  const remove = db.transaction(() => {
    db.prepare(`DELETE FROM github_repositories WHERE id = ?`).run(id);
    db.prepare(
      `DELETE FROM signals
       WHERE source_id = 'github'
         AND json_extract(metadata, '$.repository') = ?`,
    ).run(existing.repo_name);
  });
  remove();

  return c.body(null, 204);
});
