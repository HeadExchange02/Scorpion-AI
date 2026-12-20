#!/usr/bin/env node
/**
 * One-time local setup (works on Windows, macOS, Linux):
 *   npm run setup
 * (`npm run setup` first runs `npm install`, which also installs Backend, Frontend and Admin dependencies)
 * - creates Backend/.env from .env.example with fresh random auth secrets
 * - creates Frontend/.env.local and Admin/.env.local
 * - gives the API and the website the same random REVALIDATE_SECRET
 * Never overwrites an existing env file.
 */
import { randomBytes } from "node:crypto";
import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const secret = () => randomBytes(48).toString("base64url");
const readVar = (file, name) => (existsSync(file) ? (readFileSync(file, "utf8").match(new RegExp(`^${name}=(.*)$`, "m"))?.[1] ?? "").trim() : "");

for (const app of ["Backend", "Frontend", "Admin"]) {
  if (!existsSync(join(root, app, "node_modules"))) {
    console.error(`${app} dependencies are missing. Run: npm install`);
    process.exit(1);
  }
}

const backendEnv = join(root, "Backend", ".env");
const frontendEnv = join(root, "Frontend", ".env.local");
const adminEnv = join(root, "Admin", ".env.local");

// One shared revalidation secret: reuse whichever side already has one.
const revalidateSecret = readVar(backendEnv, "REVALIDATE_SECRET") || readVar(frontendEnv, "REVALIDATE_SECRET") || secret();

if (existsSync(backendEnv)) {
  let text = readFileSync(backendEnv, "utf8");
  if (!readVar(backendEnv, "REVALIDATE_SECRET")) {
    text = /^REVALIDATE_SECRET=.*$/m.test(text) ? text.replace(/^REVALIDATE_SECRET=.*$/m, `REVALIDATE_SECRET=${revalidateSecret}`) : `${text.trimEnd()}\n\n# Website cache refresh (same value in Frontend/.env.local)\nREVALIDATE_SECRET=${revalidateSecret}\n`;
    writeFileSync(backendEnv, text);
    console.log("Added REVALIDATE_SECRET to Backend/.env.");
  } else console.log("Backend/.env already exists, leaving it as it is.");
} else {
  copyFileSync(join(root, "Backend", ".env.example"), backendEnv);
  const text = readFileSync(backendEnv, "utf8")
    .replace(/^CUSTOMER_AUTH_SECRET=.*$/m, `CUSTOMER_AUTH_SECRET=${secret()}`)
    .replace(/^ADMIN_AUTH_SECRET=.*$/m, `ADMIN_AUTH_SECRET=${secret()}`)
    .replace(/^N8N_SIGNING_SECRET=.*$/m, `N8N_SIGNING_SECRET=${secret()}`)
    .replace(/^REVALIDATE_SECRET=.*$/m, `REVALIDATE_SECRET=${revalidateSecret}`);
  writeFileSync(backendEnv, text);
  console.log("Created Backend/.env with new random secrets.");
}

if (existsSync(frontendEnv)) console.log("Frontend/.env.local already exists, leaving it as it is.");
else {
  const text = readFileSync(join(root, "Frontend", ".env.example"), "utf8").replace(/^REVALIDATE_SECRET=.*$/m, `REVALIDATE_SECRET=${revalidateSecret}`);
  writeFileSync(frontendEnv, text);
  console.log("Created Frontend/.env.local.");
}

if (existsSync(adminEnv)) console.log("Admin/.env.local already exists, leaving it as it is.");
else {
  copyFileSync(join(root, "Admin", ".env.example"), adminEnv);
  console.log("Created Admin/.env.local.");
}

console.log(`
Next steps:
  1. Open Backend/.env and set DATABASE_URL (Supabase > Connect > Session pooler, with your database password).
  2. Set SEED_ADMIN_EMAIL and a strong SEED_ADMIN_PASSWORD (16+ characters), then run:  npm run migrate  and  npm run seed
  3. Start Backend + Frontend:  npm run dev
       API      http://localhost:4000/api/health
       Website  http://localhost:3000
     Admin app, when you need it:  npm run dev:admin
       http://localhost:3001  (sign in with the seed admin, then set up 2FA)
`);
