#!/usr/bin/env node
/** Runs before `npm run dev` and stops early with a clear message if setup is missing. */
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const problems = [];
if (!existsSync(join(root, "Backend", "node_modules", "better-auth"))) problems.push("Backend dependencies are not installed.");
if (!existsSync(join(root, "Frontend", "node_modules", "next"))) problems.push("Frontend dependencies are not installed.");
if (!existsSync(join(root, "Admin", "node_modules", "next"))) problems.push("Admin dependencies are not installed.");
if (!existsSync(join(root, "Backend", ".env"))) problems.push("Backend/.env is missing.");
if (problems.length) {
  console.error(`\nSetup needed:\n  - ${problems.join("\n  - ")}\n\nRun this once from the project folder:\n  npm run setup\n`);
  process.exit(1);
}
