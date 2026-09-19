import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

const url = process.env.DATABASE_URL;
if (!url) {
  throw new Error("DATABASE_URL is required");
}

const packageRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), "../..");
const migrationsFolder =
  process.env.MIGRATIONS_FOLDER ?? path.join(packageRoot, "drizzle");

const client = postgres(url, { max: 1 });
const db = drizzle(client);

async function main() {
  console.log(`Running migrations from ${migrationsFolder}...`);
  await migrate(db, { migrationsFolder });
  console.log("Migrations complete.");
  await client.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
