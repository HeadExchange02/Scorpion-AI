import mongoose from "mongoose";
import { getEnv } from "./env.js";
import { logger } from "./logger.js";

mongoose.set("strictQuery", true);

/** Connects mongoose and returns the native Db handle (shared with Better Auth). */
export async function connectDatabase(uri = getEnv().MONGODB_URI, dbName = getEnv().MONGODB_DB) {
  if (mongoose.connection.readyState !== 1) {
    await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 10000 });
    logger.info("MongoDB connected", { db: dbName });
  }
  return mongoose.connection.getClient().db(dbName);
}

export function getNativeDb() {
  return mongoose.connection.getClient().db(mongoose.connection.name);
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
}

export async function pingDatabase() {
  if (mongoose.connection.readyState !== 1) return false;
  try {
    await mongoose.connection.db.admin().ping();
    return true;
  } catch {
    return false;
  }
}
