import { logger } from "../config/logger.js";
import { HttpError } from "../utils/http.js";

export function notFoundHandler(req, res) {
  res.status(404).json({ error: { code: "NOT_FOUND", message: `No route for ${req.method} ${req.path}` } });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  if (err instanceof HttpError || (typeof err?.status === "number" && err.status < 500 && err.expose !== false)) {
    return res.status(err.status).json({ error: { code: err.code ?? "ERROR", message: err.message, ...(err.details ? { details: err.details } : {}) } });
  }
  // Postgres: malformed id/number/date, missing required value, or a value the table does not allow.
  if (["22P02", "22003", "22007", "22008", "23502", "23514"].includes(err?.code)) {
    logger.warn("Database refused a value", { code: err.code, table: err.table, constraint: err.constraint, column: err.column });
    return res.status(400).json({ error: { code: "BAD_REQUEST", message: "Some of the values are not valid." } });
  }
  if (err?.code === "23505") {
    return res.status(409).json({ error: { code: "CONFLICT", message: "That slug or value is already in use." } });
  }
  logger.error("Unhandled error", { err, path: req.path, method: req.method });
  res.status(500).json({ error: { code: "INTERNAL", message: "Something went wrong. Please try again." } });
}
