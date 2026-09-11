/**
 * Usage:
 *   node --env-file=.env.local scripts/migrate.mjs          # dev (localhost)
 *   node --env-file=.env.production scripts/migrate.mjs     # prod (Aiven)
 */
import pg from "pg";
import { readFileSync, existsSync, readdirSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = join(__dirname, "..");
const schema = readFileSync(join(projectRoot, "app/lib/schema.sql"), "utf8");

// Ordered, idempotent migration files applied after the base schema.
const migrationsDir = join(projectRoot, "app/lib/migrations");
const migrationFiles = existsSync(migrationsDir)
  ? readdirSync(migrationsDir)
      .filter((f) => f.endsWith(".sql"))
      .sort()
  : [];

if (!process.env.DATABASE_URL) {
  console.error("Error: DATABASE_URL is not set.");
  process.exit(1);
}

const isLocalhost =
  process.env.DATABASE_URL.includes("localhost") ||
  process.env.DATABASE_URL.includes("127.0.0.1");

function getSslConfig() {
  if (isLocalhost) return false;
  // Managed providers (Neon) use publicly-trusted certs — verify against the
  // built-in CA bundle. No bundled CA file needed.
  return { rejectUnauthorized: true };
}

// Strip sslmode from URL — we configure SSL manually via the ssl option
const connectionString = process.env.DATABASE_URL.replace(/[?&]sslmode=[^&]*/g, "");

const client = new pg.Client({
  connectionString,
  ssl: getSslConfig(),
});

await client.connect();
console.log("Running migration...");

function runSql(sql) {
  // Strip `--` line comments before splitting so a ";" inside a comment does
  // not break statement boundaries. (No string literals contain "--" here.)
  const withoutComments = sql
    .split("\n")
    .map((line) => {
      const idx = line.indexOf("--");
      return idx === -1 ? line : line.slice(0, idx);
    })
    .join("\n");

  const statements = withoutComments
    .split(";")
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  return statements;
}

// Base schema
for (const statement of runSql(schema)) {
  await client.query(statement);
}

// Ordered migrations
for (const file of migrationFiles) {
  console.log(`Applying migration: ${file}`);
  const sql = readFileSync(join(migrationsDir, file), "utf8");
  for (const statement of runSql(sql)) {
    await client.query(statement);
  }
}

console.log("Migration complete.");
await client.end();
