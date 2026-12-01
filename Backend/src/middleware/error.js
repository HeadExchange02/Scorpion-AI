import mongoose from "mongoose";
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
  if (err instanceof mongoose.Error.ValidationError) {
    const fields = Object.fromEntries(Object.entries(err.errors).map(([key, value]) => [key, value.message]));
    return res.status(400).json({ error: { code: "BAD_REQUEST", message: "Please check the highlighted fields.", details: { fields } } });
  }
  if (err instanceof mongoose.Error.CastError) {
    return res.status(400).json({ error: { code: "BAD_REQUEST", message: `Invalid ${err.path}.` } });
  }
  if (err?.code === 11000) {
    return res.status(409).json({ error: { code: "CONFLICT", message: "That slug or value is already in use." } });
  }
  logger.error("Unhandled error", { err, path: req.path, method: req.method });
  res.status(500).json({ error: { code: "INTERNAL", message: "Something went wrong. Please try again." } });
}
