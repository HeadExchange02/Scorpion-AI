/**
 * Versioned SQL migrations (no extra dependency).
 *   npm run migrate              apply all pending files in migrations/, in order
 *   npm run migrate:status       list applied / pending
 * Each file runs in one transaction: it applies completely or not at all.
 * Applied files are recorded in public.schema_migrations. To undo something, add a new file;
 * never edit or delete one that has already been applied.
 */
import { readFile, readdir } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { connectDatabase, disconnectDatabase } from "../src/config/db.js";
import { logger } from "../src/config/logger.js";

const DIR = new URL("../migrations/", import.meta.url);

/** Creates the bookkeeping table. Same lock-down as every other table: no access through the public API keys. */
const SETUP = `
  create table if not exists public.schema_migrations (name text primary key, applied_at timestamptz not null default now());
  alter table public.schema_migrations enable row level security;
`;

export async function status(db) {
  await db.query(SETUP);
  const applied = new Map((await db.query("select name, applied_at from public.schema_migrations")).rows.map((row) => [row.name, row.applied_at]));
  const files = (await readdir(DIR)).filter((file) => /^\d{4}_\w+\.sql$/.test(file)).sort();
  return files.map((name) => ({ name, appliedAt: applied.get(name) ?? null }));
}

export async function up(db) {
  const done = [];
  for (const { name, appliedAt } of await status(db)) {
    if (appliedAt) continue;
    logger.info(`Applying ${name}`);
    const sql = await readFile(new URL(name, DIR), "utf8");
    const client = await db.connect();
    try {
      await client.query("begin");
      await client.query(sql);
      await client.query("insert into public.schema_migrations (name) values ($1)", [name]);
      await client.query("commit");
    } catch (error) {
      await client.query("rollback").catch(() => undefined);
      throw new Error(`${name} failed, nothing from it was applied: ${error.message}`, { cause: error });
    } finally {
      client.release();
    }
    done.push(name);
  }
  return done;
}

async function main(command = "up") {
  const db = await connectDatabase();
  if (command === "up") {
    const done = await up(db);
    logger.info(done.length ? `Applied ${done.length} migration(s)` : "Database is up to date");
  } else if (command === "status") {
    for (const item of await status(db)) console.log(`${item.appliedAt ? "applied" : "PENDING"}  ${item.name}`);
  } else throw new Error(`Unknown command "${command}". Use up or status.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv[2])
    .catch((err) => {
      logger.error(err.message);
      process.exitCode = 1;
    })
    .finally(() => disconnectDatabase());
}
