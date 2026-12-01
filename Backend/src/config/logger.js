/** Minimal structured logger (JSON lines in production, readable in development). */
const levels = { debug: 10, info: 20, warn: 30, error: 40 };
const min = levels[process.env.LOG_LEVEL ?? (process.env.NODE_ENV === "test" ? "warn" : "info")] ?? 20;
const json = process.env.NODE_ENV === "production";

function write(level, message, meta) {
  if (levels[level] < min) return;
  const entry = { level, time: new Date().toISOString(), msg: message, ...(meta ?? {}) };
  if (meta?.err instanceof Error) entry.err = { message: meta.err.message, stack: meta.err.stack };
  const line = json ? JSON.stringify(entry) : `[${entry.time}] ${level.toUpperCase()} ${message}${meta ? ` ${JSON.stringify({ ...entry, level: undefined, time: undefined, msg: undefined })}` : ""}`;
  (level === "error" || level === "warn" ? console.error : console.log)(line);
}

export const logger = {
  debug: (message, meta) => write("debug", message, meta),
  info: (message, meta) => write("info", message, meta),
  warn: (message, meta) => write("warn", message, meta),
  error: (message, meta) => write("error", message, meta),
};
