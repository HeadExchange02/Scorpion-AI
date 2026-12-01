#!/usr/bin/env node
/** Runs before `npm run dev` and stops early with a clear message if setup is missing. */
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const backend = join(dirname(fileURLToPath(import.meta.url)), "..", "Backend");
const problems = [];
if (!existsSync(join(backend, "node_modules", "better-auth"))) problems.push("Backend dependencies are not installed.");
if (!existsSync(join(backend, ".env"))) problems.push("Backend/.env is missing.");
if (problems.length) {
  console.error(`\nSetup needed:\n  - ${problems.join("\n  - ")}\n\nRun this once from the project folder:\n  npm run setup\n`);
  process.exit(1);
}
