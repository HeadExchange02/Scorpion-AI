#!/usr/bin/env node
/**
 * Runs before `npm run dev`.
 * - Stops early with a clear message if dependencies or Backend/.env are missing.
 * - Stops if a port (4000 API, 3000 website, 3001 admin) is already taken, so one app does not silently fail.
 * - Warns (does not stop) if MONGODB_URI still points at a local MongoDB that is not running.
 */
import { existsSync, readFileSync } from "node:fs";
import net from "node:net";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const problems = [];
if (!existsSync(join(root, "Backend", "node_modules", "better-auth"))) problems.push("Backend dependencies are not installed.");
if (!existsSync(join(root, "Frontend", "node_modules", "next"))) problems.push("Frontend dependencies are not installed.");
if (!existsSync(join(root, "Admin", "node_modules", "next"))) problems.push("Admin dependencies are not installed.");
if (!existsSync(join(root, "Backend", ".env"))) problems.push("Backend/.env is missing.");
if (!existsSync(join(root, "Frontend", ".env.local"))) problems.push("Frontend/.env.local is missing.");
if (!existsSync(join(root, "Admin", ".env.local"))) problems.push("Admin/.env.local is missing.");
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
const canConnect = (host, port) =>
  new Promise((resolve) => {
    const socket = net.connect({ host, port, timeout: 1000 });
    socket.once("connect", () => (socket.destroy(), resolve(true)));
    socket.once("timeout", () => (socket.destroy(), resolve(false)));
    socket.once("error", () => resolve(false));
  });

const busy = [];
for (const [port, name] of [[4000, "API"], [3000, "website"], [3001, "admin app"]]) {
  if (!(await portFree(port))) busy.push(`Port ${port} (${name}) is already in use.`);
}
if (busy.length) {
  console.error(`\n${busy.join("\n")}\nAn older "npm run dev" may still be running. Close it (Ctrl+C in its window) and try again.\n`);
  process.exit(1);
}

const uri = readVar(join(root, "Backend", ".env"), "MONGODB_URI");
const local = uri.match(/^mongodb:\/\/(localhost|127\.0\.0\.1)(?::(\d+))?/);
if (!uri) {
  console.warn("\nWarning: MONGODB_URI is empty in Backend/.env. The website and admin app will start, but the API cannot.\n");
} else if (local && !(await canConnect("127.0.0.1", Number(local[2] ?? 27017)))) {
  console.warn(
    "\nWarning: MONGODB_URI in Backend/.env points to a local MongoDB that is not running.\n" +
      "Set it to your Atlas connection string (mongodb+srv://...), then run  npm run migrate  and  npm run seed.\n" +
      "The website and admin app will still start; the API waits until you save Backend/.env.\n",
  );
}
