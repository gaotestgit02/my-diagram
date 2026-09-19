import "dotenv/config";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import api from "./app.js";

const packageRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const staticDir = process.env.STATIC_DIR ?? path.join(packageRoot, "public");
const port = Number(process.env.PORT ?? 3001);

const app = new Hono();
app.route("/", api);

if (existsSync(staticDir)) {
  app.use(
    "/*",
    serveStatic({
      root: staticDir,
      rewriteRequestPath: (p) => p,
    }),
  );

  app.get("*", (c) => {
    if (c.req.path.startsWith("/api")) {
      return c.json({ error: "Not found" }, 404);
    }
    const indexPath = path.join(staticDir, "index.html");
    if (!existsSync(indexPath)) {
      return c.text("Frontend not built", 500);
    }
    return c.html(readFileSync(indexPath, "utf8"));
  });
}

serve({ fetch: app.fetch, port, hostname: "0.0.0.0" }, () => {
  console.log(`diagram-io listening on http://0.0.0.0:${port}`);
  if (existsSync(staticDir)) {
    console.log(`Serving SPA from ${staticDir}`);
  }
});
