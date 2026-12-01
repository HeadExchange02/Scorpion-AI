/**
 * Versioned MongoDB migrations (no extra dependency).
 *   npm run migrate              apply all pending migrations (in order)
 *   npm run migrate:status       list applied / pending
 *   npm run migrate:down         roll back the last applied migration
 *   npm run migrate:create name  create migrations/<timestamp>-name.js
 * Each migration exports `up({ db, mongoose })` and `down({ db, mongoose })`.
 * Applied migrations are recorded in the `_migrations` collection.
 */
import { readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import mongoose from "mongoose";
import { connectDatabase, disconnectDatabase } from "../src/config/db.js";
import { logger } from "../src/config/logger.js";

const DIR = fileURLToPath(new URL("../migrations/", import.meta.url));
const COLLECTION = "_migrations";

async function listFiles() {
  return (await readdir(DIR)).filter((file) => /^\d+-[\w-]+\.js$/.test(file)).sort();
}

export async function status(db) {
  const applied = new Map((await db.collection(COLLECTION).find().toArray()).map((row) => [row.name, row.appliedAt]));
  return (await listFiles()).map((name) => ({ name, appliedAt: applied.get(name) ?? null }));
}

export async function up(db) {
  const done = [];
  for (const item of await status(db)) {
    if (item.appliedAt) continue;
    const migration = await import(pathToFileURL(join(DIR, item.name)).href);
    logger.info(`Applying ${item.name}`);
    await migration.up({ db, mongoose });
    await db.collection(COLLECTION).insertOne({ name: item.name, appliedAt: new Date() });
    done.push(item.name);
  }
  return done;
}

export async function down(db) {
  const last = await db.collection(COLLECTION).find().sort({ name: -1 }).limit(1).next();
  if (!last) return null;
  const migration = await import(pathToFileURL(join(DIR, last.name)).href);
  logger.info(`Rolling back ${last.name}`);
  await migration.down({ db, mongoose });
  await db.collection(COLLECTION).deleteOne({ name: last.name });
  return last.name;
}

async function create(name) {
  const slug = String(name ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (!slug) throw new Error("Usage: npm run migrate:create <name>");
  const stamp = new Date().toISOString().replace(/\D/g, "").slice(0, 14);
  const file = join(DIR, `${stamp}-${slug}.js`);
  await writeFile(file, `/** ${slug} */\nexport async function up({ db }) {\n  // e.g. await db.collection("leads").updateMany({}, { $set: { newField: null } });\n}\n\nexport async function down({ db }) {\n  // undo what up() did\n}\n`);
  logger.info(`Created ${file}`);
}

async function main() {
  const [command = "up", arg] = process.argv.slice(2);
  if (command === "create") return create(arg);
  const db = await connectDatabase();
  if (command === "status") {
    for (const item of await status(db)) console.log(`${item.appliedAt ? "applied " : "pending "} ${item.name}${item.appliedAt ? `  (${item.appliedAt.toISOString()})` : ""}`);
  } else if (command === "down") {
    const name = await down(db);
    logger.info(name ? `Rolled back ${name}` : "Nothing to roll back.");
  } else {
    const done = await up(db);
    logger.info(done.length ? `Applied ${done.length} migration(s).` : "Database is up to date.");
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main()
    .catch((err) => {
      logger.error(err.message);
      process.exitCode = 1;
    })
    .finally(() => disconnectDatabase());
}
