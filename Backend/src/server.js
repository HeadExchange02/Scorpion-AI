import { createAdminAuth, createCustomerAuth } from "./auth/index.js";
import { connectDatabase, disconnectDatabase } from "./config/db.js";
import { getEnv } from "./config/env.js";
import { logger } from "./config/logger.js";
import { createApp } from "./app.js";
import { recordExpired } from "./services/entitlements.service.js";

async function main() {
  const env = getEnv();
  const db = await connectDatabase();
  const customerAuth = createCustomerAuth(db);
  const adminAuth = createAdminAuth(db);
  const app = createApp({ customerAuth, adminAuth });

  const server = app.listen(env.PORT, () => logger.info(`Scorpion AI API listening on :${env.PORT}`, { env: env.NODE_ENV }));

  // Hourly housekeeping: record expired entitlements (access is already denied at expiry).
  const timer = setInterval(() => recordExpired().catch((err) => logger.error("Expiry job failed", { err })), 60 * 60 * 1000);
  timer.unref();

  const shutdown = async (signal) => {
    logger.info(`${signal} received, shutting down`);
    clearInterval(timer);
    server.close(async () => {
      await disconnectDatabase().catch(() => undefined);
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

main().catch((err) => {
  if (/ECONNREFUSED|ENOTFOUND|ETIMEDOUT|timeout|password authentication|Tenant or user not found|Invalid URL/i.test(`${err?.code} ${err?.message}`)) {
    logger.error(`Cannot connect to Supabase: ${err.message}`);
    logger.error("Check DATABASE_URL in Backend/.env: copy it from Supabase > Connect > Session pooler and replace [YOUR-PASSWORD] with the database password (letters and numbers only, or URL-encoded).");
    process.exit(1);
  }
  logger.error("Failed to start", { err });
  process.exit(1);
});
