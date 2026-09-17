import { Hono } from "hono";
import { cors } from "hono/cors";
import { eq, desc } from "drizzle-orm";
import { ZodError } from "zod";
import {
  CreateDiagramSchema,
  UpdateDiagramSchema,
  RenameDiagramSchema,
  DEFAULT_APP_STATE,
} from "@diagram-io/shared";
import { db } from "./db/index.js";
import { diagrams } from "./db/schema.js";

const app = new Hono().basePath("/api");

app.use("*", cors());

function serialize(row: typeof diagrams.$inferSelect) {
  return {
    id: row.id,
    name: row.name,
    elements: row.elements ?? [],
    appState: { ...DEFAULT_APP_STATE, ...(row.appState ?? {}) },
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

app.get("/health", (c) => c.json({ ok: true }));

app.get("/diagrams", async (c) => {
  const rows = await db
    .select({
      id: diagrams.id,
      name: diagrams.name,
      createdAt: diagrams.createdAt,
      updatedAt: diagrams.updatedAt,
    })
    .from(diagrams)
    .orderBy(desc(diagrams.updatedAt));

  return c.json(
    rows.map((r) => ({
      id: r.id,
      name: r.name,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    })),
  );
});

app.post("/diagrams", async (c) => {
  const body = CreateDiagramSchema.parse(await c.req.json().catch(() => ({})));
  const [row] = await db
    .insert(diagrams)
    .values({
      name: body.name ?? "Untitled",
      elements: [],
      appState: DEFAULT_APP_STATE,
    })
    .returning();

  return c.json(serialize(row), 201);
});

app.get("/diagrams/:id", async (c) => {
  const id = c.req.param("id");
  const [row] = await db.select().from(diagrams).where(eq(diagrams.id, id));
  if (!row) return c.json({ error: "Not found" }, 404);
  return c.json(serialize(row));
});

app.put("/diagrams/:id", async (c) => {
  const id = c.req.param("id");
  const body = UpdateDiagramSchema.parse(await c.req.json());

  const [existing] = await db.select().from(diagrams).where(eq(diagrams.id, id));
  if (!existing) return c.json({ error: "Not found" }, 404);

  const [row] = await db
    .update(diagrams)
    .set({
      name: body.name ?? existing.name,
      elements: body.elements ?? existing.elements,
      appState: body.appState
        ? { ...DEFAULT_APP_STATE, ...existing.appState, ...body.appState }
        : existing.appState,
      updatedAt: new Date(),
    })
    .where(eq(diagrams.id, id))
    .returning();

  return c.json(serialize(row));
});

app.patch("/diagrams/:id", async (c) => {
  const id = c.req.param("id");
  const body = RenameDiagramSchema.parse(await c.req.json());

  const [row] = await db
    .update(diagrams)
    .set({ name: body.name, updatedAt: new Date() })
    .where(eq(diagrams.id, id))
    .returning();

  if (!row) return c.json({ error: "Not found" }, 404);
  return c.json(serialize(row));
});

app.delete("/diagrams/:id", async (c) => {
  const id = c.req.param("id");
  const [row] = await db.delete(diagrams).where(eq(diagrams.id, id)).returning();
  if (!row) return c.json({ error: "Not found" }, 404);
  return c.json({ ok: true });
});

app.onError((err, c) => {
  console.error(err);
  if (err instanceof ZodError) {
    return c.json({ error: "Invalid request", details: err.flatten() }, 400);
  }
  return c.json({ error: err instanceof Error ? err.message : "Internal error" }, 500);
});

export default app;
export { app };
