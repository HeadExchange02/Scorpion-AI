#!/usr/bin/env node
/**
 * Runs before `npm run dev`.
 * - Stops early with a clear message if dependencies or Backend/.env are missing.
 * - Stops if a port (4000 Backend, 3000 Frontend) is already taken, so neither part silently fails.
 * - Warns (does not stop) if DATABASE_URL (Supabase) is not filled in yet.
 */
import { existsSync, readFileSync } from "node:fs";
import net from "node:net";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const problems = [];
if (!existsSync(join(root, "Backend", "node_modules", "better-auth"))) problems.push("Backend dependencies are not installed.");
if (!existsSync(join(root, "Frontend", "node_modules", "next"))) problems.push("Frontend dependencies are not installed.");
if (!existsSync(join(root, "Backend", ".env"))) problems.push("Backend/.env is missing.");
if (!existsSync(join(root, "Frontend", ".env.local"))) problems.push("Frontend/.env.local is missing.");
if (problems.length) {
  console.error(`\nSetup needed:\n  - ${problems.join("\n  - ")}\n\nRun this once from the project folder:\n  npm run setup\n`);
  process.exit(1);
}

const readVar = (file, name) => (readFileSync(file, "utf8").match(new RegExp(`^${name}=(.*)$`, "m"))?.[1] ?? "").trim();
const portFree = (port) =>
  new Promise((resolve) => {
    const server = net.createServer();
    server.once("error", () => resolve(false));
    server.once("listening", () => server.close(() => resolve(true)));
    server.listen(port);
  });

const busy = [];
for (const [port, name] of [[4000, "API"], [3000, "website"]]) {
  if (!(await portFree(port))) busy.push(`Port ${port} (${name}) is already in use.`);
}
if (busy.length) {
  console.error(`\n${busy.join("\n")}\nAn older "npm run dev" may still be running. Close it (Ctrl+C in its window) and try again.\n`);
  process.exit(1);
}

const databaseUrl = readVar(join(root, "Backend", ".env"), "DATABASE_URL");
if (!databaseUrl || databaseUrl.includes("[YOUR-PASSWORD]")) {
  console.warn(
    "\nWarning: DATABASE_URL is not filled in yet in Backend/.env.\n" +
      "Copy it from Supabase > Connect > Session pooler and put your database password in it, then run  npm run seed.\n" +
      "The website will still start; the API waits until you save Backend/.env.\n",
  );
}
