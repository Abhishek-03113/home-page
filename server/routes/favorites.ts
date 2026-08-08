import { Hono } from "hono";
import { z } from "zod";
import { db } from "../db/client.ts";

export const favoritesRouter = new Hono();

type FavoriteRow = {
  id: string;
  title: string;
  url: string;
  icon: string | null;
  category: string;
  hidden: number;
  position: number;
  created_at: string;
  updated_at: string;
};

function toApi(row: FavoriteRow) {
  return {
    id: row.id,
    title: row.title,
    url: row.url,
    icon: row.icon,
    category: row.category,
    hidden: row.hidden === 1,
    position: row.position,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

favoritesRouter.get("/", (c) => {
  const rows = db
    .prepare(`SELECT * FROM favorites ORDER BY position ASC, created_at ASC`)
    .all() as FavoriteRow[];
  return c.json(rows.map(toApi));
});

const createSchema = z.object({
  title: z.string().min(1).max(200),
  url: z.string().url().max(2000),
  category: z.string().min(1).max(50).default("productivity"),
  icon: z.string().nullable().optional(),
  hidden: z.boolean().optional(),
  position: z.number().int().optional(),
});

favoritesRouter.post("/", async (c) => {
  const body = createSchema.safeParse(await c.req.json());
  if (!body.success) return c.json({ error: "Invalid request" }, 400);

  const id = crypto.randomUUID();
  const maxPos = db.prepare(`SELECT COALESCE(MAX(position), -1) AS m FROM favorites`).get() as {
    m: number;
  };
  const position = body.data.position ?? maxPos.m + 1;

  db.prepare(
    `INSERT INTO favorites (id, title, url, icon, category, hidden, position)
     VALUES (@id, @title, @url, @icon, @category, @hidden, @position)`,
  ).run({
    id,
    title: body.data.title,
    url: body.data.url,
    icon: body.data.icon ?? null,
    category: body.data.category,
    hidden: body.data.hidden ? 1 : 0,
    position,
  });

  const row = db.prepare(`SELECT * FROM favorites WHERE id = ?`).get(id) as FavoriteRow;
  return c.json(toApi(row), 201);
});

const patchSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  url: z.string().url().max(2000).optional(),
  category: z.string().min(1).max(50).optional(),
  icon: z.string().nullable().optional(),
  hidden: z.boolean().optional(),
  position: z.number().int().optional(),
});

favoritesRouter.patch("/:id", async (c) => {
  const id = c.req.param("id");
  const existing = db.prepare(`SELECT * FROM favorites WHERE id = ?`).get(id) as FavoriteRow | undefined;
  if (!existing) return c.json({ error: "Not found" }, 404);

  const body = patchSchema.safeParse(await c.req.json());
  if (!body.success) return c.json({ error: "Invalid request" }, 400);

  const next = {
    title: body.data.title ?? existing.title,
    url: body.data.url ?? existing.url,
    category: body.data.category ?? existing.category,
    icon: body.data.icon !== undefined ? body.data.icon : existing.icon,
    hidden: body.data.hidden !== undefined ? (body.data.hidden ? 1 : 0) : existing.hidden,
    position: body.data.position ?? existing.position,
  };

  db.prepare(
    `UPDATE favorites SET title=@title, url=@url, category=@category, icon=@icon,
     hidden=@hidden, position=@position, updated_at=datetime('now') WHERE id=@id`,
  ).run({ id, ...next });

  const row = db.prepare(`SELECT * FROM favorites WHERE id = ?`).get(id) as FavoriteRow;
  return c.json(toApi(row));
});

favoritesRouter.delete("/:id", (c) => {
  const id = c.req.param("id");
  const result = db.prepare(`DELETE FROM favorites WHERE id = ?`).run(id);
  if (result.changes === 0) return c.json({ error: "Not found" }, 404);
  return c.body(null, 204);
});
