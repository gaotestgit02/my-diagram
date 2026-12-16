import { spawn } from "node:child_process";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const preferredApiPort = Number(process.env.PORT || process.env.API_PORT || 3001);
const maxAttempts = 50;

function canListen(port) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.unref();
    server.once("error", () => resolve(false));
    server.listen(port, "127.0.0.1", () => {
      server.close(() => resolve(true));
    });
  });
}

async function findFreePort(from, attempts) {
  for (let port = from; port < from + attempts; port++) {
    if (await canListen(port)) return port;
  }
  throw new Error(`No free API port in ${from}–${from + attempts - 1}`);
}

function run(command, args, env = {}) {
  return spawn(command, args, {
    cwd: root,
    env: { ...process.env, ...env },
    stdio: "inherit",
    shell: process.platform === "win32",
  });
}

function waitForExit(child) {
  return new Promise((resolve, reject) => {
    child.once("error", reject);
    child.once("exit", (code, signal) => {
      if (signal) reject(new Error(`${child.spawnargs.join(" ")} exited via ${signal}`));
      else if (code === 0) resolve();
      else reject(new Error(`${child.spawnargs.join(" ")} exited with code ${code}`));
    });
  });
}

const apiPort = await findFreePort(preferredApiPort, maxAttempts);
if (apiPort !== preferredApiPort) {
  console.log(`Port ${preferredApiPort} is busy — API will use ${apiPort}`);
} else {
  console.log(`API port ${apiPort}`);
}

const buildShared = run("pnpm", ["--filter", "@diagram-io/shared", "build"]);
await waitForExit(buildShared);

const children = [
  run("pnpm", ["--filter", "@diagram-io/shared", "run", "dev"]),
  run("pnpm", ["--filter", "@diagram-io/api", "run", "dev"], {
    PORT: String(apiPort),
  }),
  run("pnpm", ["--filter", "@diagram-io/web", "run", "dev"], {
    API_PORT: String(apiPort),
  }),
];

let shuttingDown = false;

function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    if (!child.killed) child.kill("SIGTERM");
  }
  setTimeout(() => process.exit(code), 200).unref();
}

for (const child of children) {
  child.on("exit", (code, signal) => {
    if (shuttingDown) return;
    if (signal === "SIGTERM" || signal === "SIGINT") return;
    console.error(`A dev process exited (code=${code ?? "null"} signal=${signal ?? "null"})`);
    shutdown(code && code !== 0 ? code : 1);
  });
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));
