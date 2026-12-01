#!/usr/bin/env node
/**
 * One-time local setup (works on Windows, macOS, Linux):
 *   npm run setup
 * (`npm run setup` first runs `npm install`, which also installs Backend dependencies)
 * - creates Backend/.env from .env.example with fresh random auth secrets
 * Never overwrites an existing Backend/.env.
 */
import { randomBytes } from "node:crypto";
import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const backend = join(root, "Backend");
const envFile = join(backend, ".env");

if (!existsSync(join(backend, "node_modules", "better-auth"))) {
  console.error("Backend dependencies are missing. Run: npm install --prefix Backend");
  process.exit(1);
}

if (existsSync(envFile)) {
  console.log("Backend/.env already exists, leaving it as it is.");
} else {
  copyFileSync(join(backend, ".env.example"), envFile);
  const secret = () => randomBytes(48).toString("base64url");
  const text = readFileSync(envFile, "utf8")
    .replace(/^CUSTOMER_AUTH_SECRET=.*$/m, `CUSTOMER_AUTH_SECRET=${secret()}`)
    .replace(/^ADMIN_AUTH_SECRET=.*$/m, `ADMIN_AUTH_SECRET=${secret()}`)
    .replace(/^N8N_SIGNING_SECRET=.*$/m, `N8N_SIGNING_SECRET=${secret()}`);
  writeFileSync(envFile, text);
  console.log("Created Backend/.env with new random secrets.");
}

console.log(`
Next steps:
  1. Open Backend/.env and set MONGODB_URI (your Atlas connection string).
  2. Set SEED_ADMIN_EMAIL and a strong SEED_ADMIN_PASSWORD (16+ characters), then run:  npm run migrate  and  npm run seed
  3. Start the API:  npm run dev   ->  http://localhost:4000/api/health
`);
