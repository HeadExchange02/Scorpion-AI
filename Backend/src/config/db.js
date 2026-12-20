import pg from "pg";
import { getEnv } from "./env.js";
import { logger } from "./logger.js";

/**
 * One shared connection pool to Supabase Postgres, used by the data layer
 * (src/db/model.js) and by both Better Auth instances.
 */
let pool = null;

const LOCAL_HOSTS = ["localhost", "127.0.0.1", "[::1]"];

/** Connects (once) and returns the pool. Throws if the database cannot be reached. */
export async function connectDatabase(connectionString = getEnv().DATABASE_URL) {
  if (pool) return pool;
  const env = getEnv();
  const url = new URL(connectionString);
  url.searchParams.delete("sslmode"); // would override the ssl option below
  // Always encrypted. With DATABASE_CA_CERT (Supabase > Database Settings > SSL) the server's identity is checked too.
  const ssl = LOCAL_HOSTS.includes(url.hostname) ? false : env.DATABASE_CA_CERT ? { ca: env.DATABASE_CA_CERT.replaceAll("\\n", "\n") } : { rejectUnauthorized: false };
  const next = new pg.Pool({ connectionString: url.href, ssl, max: env.DATABASE_POOL_MAX, connectionTimeoutMillis: 10_000, idleTimeoutMillis: 30_000 });
  next.on("error", (err) => logger.warn("Idle database connection dropped", { err }));
  try {
    await next.query("select 1");
  } catch (error) {
    await next.end().catch(() => undefined);
    throw error;
  }
  pool = next;
  logger.info("Postgres connected", { host: url.hostname });
  return pool;
}

/** Runs parameterised SQL and returns the rows. Never build SQL from user input. */
export async function query(sql, params = []) {
  if (!pool) throw new Error("The database is not connected yet.");
  return (await pool.query(sql, params)).rows;
}

export async function disconnectDatabase() {
  const current = pool;
  pool = null;
  await current?.end();
}

export async function pingDatabase() {
  try {
    await query("select 1");
    return true;
  } catch {
    return false;
  }
}
