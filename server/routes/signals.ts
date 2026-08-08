import { Hono } from "hono";
import { listSignals, refreshSource, getSource } from "../signals/engine.ts";

export const signalsRouter = new Hono();
export const signalSourcesRouter = new Hono();

signalsRouter.get("/", async (c) => {
  const source = c.req.query("source") || undefined;
  const limitRaw = c.req.query("limit");
  const offsetRaw = c.req.query("offset");
  const limit = limitRaw ? Number(limitRaw) : undefined;
  const offset = offsetRaw ? Number(offsetRaw) : undefined;

  try {
    const result = await listSignals({
      source,
      limit: Number.isFinite(limit) ? limit : undefined,
      offset: Number.isFinite(offset) ? offset : undefined,
    });
    return c.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Signals unavailable";
    return c.json({ error: message, signals: [], total: 0, hasMore: false }, 502);
  }
});

signalSourcesRouter.post("/:id/refresh", async (c) => {
  const id = c.req.param("id");
  const source = getSource(id);
  if (!source) return c.json({ error: "Not found" }, 404);

  const result = await refreshSource(id);
  if (!result.ok && result.error === "Source not found") {
    return c.json({ error: "Not found" }, 404);
  }
  if (!result.ok) {
    return c.json({ error: result.error ?? "Source unavailable" }, 502);
  }
  return c.json({ ok: true });
});
