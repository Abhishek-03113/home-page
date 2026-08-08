import fs from "fs";
import { createReadStream, statSync } from "fs";
import path from "path";
import { Readable } from "stream";
import { Hono } from "hono";
import { z } from "zod";
import { db } from "../db/client.ts";
import {
  clearActiveIfMatches,
  getActiveWallpaperId,
  setActiveWallpaperId,
} from "../lib/active-wallpaper.ts";
import { MAX_WALLPAPER_BYTES, WALLPAPER_CACHE, WALLPAPERS_DIR } from "../lib/paths.ts";

export const wallpapersRouter = new Hono();

type WallpaperRow = {
  id: string;
  filename: string;
  content_type: string;
  size: number;
  path: string;
  created_at: string;
  updated_at: string;
};

function toApi(row: WallpaperRow) {
  return {
    id: row.id,
    filename: row.filename,
    contentType: row.content_type,
    size: row.size,
    url: `/api/assets/wallpapers/${row.id}`,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

wallpapersRouter.get("/", (c) => {
  const rows = db
    .prepare(`SELECT * FROM wallpapers ORDER BY created_at DESC`)
    .all() as WallpaperRow[];
  return c.json(rows.map(toApi));
});

wallpapersRouter.get("/active", (c) => {
  return c.json({ id: getActiveWallpaperId() });
});

const activeSchema = z.object({
  id: z.string().min(1).nullable(),
});

wallpapersRouter.put("/active", async (c) => {
  const body = activeSchema.safeParse(await c.req.json());
  if (!body.success) return c.json({ error: "Invalid request" }, 400);

  try {
    setActiveWallpaperId(body.data.id);
  } catch {
    return c.json({ error: "Wallpaper not found" }, 404);
  }

  return c.json({ id: getActiveWallpaperId() });
});

wallpapersRouter.get("/:id", (c) => {
  const id = c.req.param("id");
  const row = db.prepare(`SELECT * FROM wallpapers WHERE id = ?`).get(id) as WallpaperRow | undefined;
  if (!row) return c.json({ error: "Not found" }, 404);
  return c.json(toApi(row));
});

wallpapersRouter.post("/", async (c) => {
  const body = await c.req.parseBody();
  const file = body["file"];

  if (!file || typeof file === "string") {
    return c.json({ error: "Missing file upload" }, 400);
  }

  if (!file.type.startsWith("image/")) {
    return c.json({ error: "Invalid asset type" }, 422);
  }

  if (file.size > MAX_WALLPAPER_BYTES) {
    return c.json({ error: "Wallpaper must be 5 MB or smaller" }, 413);
  }

  const id = crypto.randomUUID();
  const ext = extFromType(file.type) ?? (path.extname(file.name) || ".bin");
  const filename = `${id}${ext}`;
  const diskPath = path.join(WALLPAPERS_DIR, filename);

  const buffer = Buffer.from(await file.arrayBuffer());
  fs.writeFileSync(diskPath, buffer);

  const save = db.transaction(() => {
    db.prepare(
      `INSERT INTO wallpapers (id, filename, content_type, size, path)
       VALUES (@id, @filename, @content_type, @size, @path)`,
    ).run({
      id,
      filename,
      content_type: file.type,
      size: file.size,
      path: filename,
    });
    setActiveWallpaperId(id);
  });
  save();

  const row = db.prepare(`SELECT * FROM wallpapers WHERE id = ?`).get(id) as WallpaperRow;
  return c.json(toApi(row), 201);
});

wallpapersRouter.delete("/:id", (c) => {
  const id = c.req.param("id");
  const row = db.prepare(`SELECT * FROM wallpapers WHERE id = ?`).get(id) as WallpaperRow | undefined;
  if (!row) return c.json({ error: "Not found" }, 404);

  const diskPath = path.join(WALLPAPERS_DIR, row.path);
  if (fs.existsSync(diskPath)) fs.unlinkSync(diskPath);

  const remove = db.transaction(() => {
    clearActiveIfMatches(id);
    db.prepare(`DELETE FROM wallpapers WHERE id = ?`).run(id);
  });
  remove();

  return c.body(null, 204);
});

/** Serve wallpaper binary with revalidation-friendly cache headers. */
export const wallpaperAssetsRouter = new Hono();

function wallpaperEtag(row: WallpaperRow): string {
  return `"${row.id}-${row.updated_at}-${row.size}"`;
}

wallpaperAssetsRouter.get("/:id", (c) => {
  const id = c.req.param("id");
  const row = db.prepare(`SELECT * FROM wallpapers WHERE id = ?`).get(id) as WallpaperRow | undefined;
  if (!row) return c.json({ error: "Not found" }, 404);

  const diskPath = path.join(WALLPAPERS_DIR, row.path);
  if (!fs.existsSync(diskPath)) return c.json({ error: "Not found" }, 404);

  const etag = wallpaperEtag(row);
  if (c.req.header("If-None-Match") === etag) {
    return c.body(null, 304, {
      "Cache-Control": WALLPAPER_CACHE,
      ETag: etag,
    });
  }

  const { size } = statSync(diskPath);
  const stream = createReadStream(diskPath);
  return new Response(Readable.toWeb(stream) as ReadableStream<Uint8Array>, {
    headers: {
      "Content-Type": row.content_type,
      "Cache-Control": WALLPAPER_CACHE,
      "Content-Length": String(size),
      ETag: etag,
    },
  });
});

function extFromType(contentType: string): string | null {
  if (contentType.includes("png")) return ".png";
  if (contentType.includes("jpeg") || contentType.includes("jpg")) return ".jpg";
  if (contentType.includes("webp")) return ".webp";
  if (contentType.includes("gif")) return ".gif";
  if (contentType.includes("svg")) return ".svg";
  return null;
}
