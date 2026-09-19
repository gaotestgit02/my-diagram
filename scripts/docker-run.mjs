#!/usr/bin/env node
/**
 * Run the diagram-io image with DATABASE_URL from apps/api/.env
 * (or process.env), rewriting localhost/127.0.0.1 → host.docker.internal so the
 * container can reach Postgres on the host.
 *
 * Usage: node scripts/docker-run.mjs [--] [extra docker run args...]
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const envPath = path.join(root, "apps/api/.env");
const image = process.env.DOCKER_IMAGE || "diagram-io";
const containerName = process.env.DOCKER_CONTAINER_NAME || "diagram-io";
const hostPort = process.env.DOCKER_PORT || "3030";

function loadEnvFile(filePath) {
  if (!existsSync(filePath)) return {};
  const out = {};
  for (const line of readFileSync(filePath, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    out[key] = value;
  }
  return out;
}

function rewriteDatabaseUrl(url) {
  try {
    const parsed = new URL(url);
    if (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1") {
      parsed.hostname = "host.docker.internal";
    }
    return parsed.toString();
  } catch {
    return url
      .replace("://localhost", "://host.docker.internal")
      .replace("://127.0.0.1", "://host.docker.internal");
  }
}

const fileEnv = loadEnvFile(envPath);
const databaseUrl = process.env.DATABASE_URL || fileEnv.DATABASE_URL;

if (!databaseUrl) {
  console.error(
    "DATABASE_URL is required. Set it in apps/api/.env or the environment.",
  );
  process.exit(1);
}

const dockerDatabaseUrl = rewriteDatabaseUrl(databaseUrl);
const extraArgs = process.argv.slice(2).filter((a) => a !== "--");

spawnSync("docker", ["rm", "-f", containerName], { stdio: "ignore" });

const args = [
  "run",
  "--rm",
  "--name",
  containerName,
  "-p",
  `${hostPort}:3000`,
  "--add-host=host.docker.internal:host-gateway",
  "-e",
  `DATABASE_URL=${dockerDatabaseUrl}`,
  "-e",
  "PORT=3000",
  "-e",
  "NODE_ENV=production",
  ...extraArgs,
  image,
];

console.log(`Starting ${image} on http://localhost:${hostPort}`);
const result = spawnSync("docker", args, { stdio: "inherit" });
process.exit(result.status ?? 1);
