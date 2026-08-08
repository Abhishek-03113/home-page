import fs from "fs";
import path from "path";
import { Hono } from "hono";
import { db } from "../db/client.ts";
import { discoverAndStoreFavicon, isStaleFaviconSource } from "../lib/favicon-discovery.ts";
import { IMMUTABLE_CACHE, FAVICONS_DIR } from "../lib/paths.ts";

export const faviconRouter = new Hono();

type FaviconRow = {
  id: string;
  domain: string;
  source_url: string;
  local_path: string;
  content_type: string;
  created_at: string;
  updated_at: string;
};

function rowToUrl(row: FaviconRow) {
  return `/api/assets/favicons/${row.id}`;
}

faviconRouter.get("/", async (c) => {
  const rawUrl = c.req.query("url");
  if (!rawUrl) return c.json({ error: "Missing url parameter" }, 400);

  let pageUrl: URL;
  try {
    pageUrl = new URL(rawUrl);
  } catch {
    return c.json({ error: "Invalid URL" }, 400);
  }

  const domain = pageUrl.hostname.replace(/^www\./i, "").toLowerCase();

  const existing = db.prepare(`SELECT * FROM favicons WHERE domain = ?`).get(domain) as
    | FaviconRow
    | undefined;

  if (existing) {
    const diskPath = path.join(FAVICONS_DIR, existing.local_path);
    const stale = isStaleFaviconSource(existing.source_url, domain);
    if (!stale && fs.existsSync(diskPath)) {
      return c.json({
        id: existing.id,
        domain: existing.domain,
        url: rowToUrl(existing),
        contentType: existing.content_type,
      });
    }
    if (fs.existsSync(diskPath)) fs.unlinkSync(diskPath);
    db.prepare(`DELETE FROM favicons WHERE id = ?`).run(existing.id);
  }

  try {
    const discovered = await discoverAndStoreFavicon(pageUrl.href);

    db.prepare(
      `INSERT INTO favicons (id, domain, source_url, local_path, content_type)
       VALUES (@id, @domain, @source_url, @local_path, @content_type)
       ON CONFLICT(domain) DO UPDATE SET
         source_url = excluded.source_url,
         local_path = excluded.local_path,
         content_type = excluded.content_type,
         updated_at = datetime('now')`,
    ).run({
      id: discovered.id,
      domain: discovered.domain,
      source_url: discovered.sourceUrl,
      local_path: discovered.localPath,
      content_type: discovered.contentType,
    });

    const row = db.prepare(`SELECT * FROM favicons WHERE domain = ?`).get(domain) as FaviconRow;

    return c.json({
      id: row.id,
      domain: row.domain,
      url: rowToUrl(row),
      contentType: row.content_type,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Favicon resolution failed";
    if (message.includes("not allowed") || message.includes("Invalid URL")) {
      return c.json({ error: message }, 400);
    }
    return c.json({ error: "Could not resolve favicon" }, 422);
  }
});

export const faviconAssetsRouter = new Hono();

faviconAssetsRouter.get("/:id", (c) => {
  const id = c.req.param("id");
  const row = db.prepare(`SELECT * FROM favicons WHERE id = ?`).get(id) as FaviconRow | undefined;
  if (!row) return c.json({ error: "Not found" }, 404);

  const diskPath = path.join(FAVICONS_DIR, row.local_path);
  if (!fs.existsSync(diskPath)) return c.json({ error: "Not found" }, 404);

  const data = fs.readFileSync(diskPath);
  return new Response(data, {
    headers: {
      "Content-Type": row.content_type,
      "Cache-Control": IMMUTABLE_CACHE,
      "Content-Length": String(data.byteLength),
    },
  });
});
