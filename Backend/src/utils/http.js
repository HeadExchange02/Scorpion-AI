export class HttpError extends Error {
  constructor(status, message, code, details) {
    super(message);
    this.status = status;
    this.code = code ?? httpCode(status);
    this.details = details;
  }
}

function httpCode(status) {
  return (
    { 400: "BAD_REQUEST", 401: "UNAUTHORIZED", 403: "FORBIDDEN", 404: "NOT_FOUND", 409: "CONFLICT", 422: "UNPROCESSABLE", 429: "RATE_LIMITED", 502: "UPSTREAM_ERROR", 504: "UPSTREAM_TIMEOUT" }[status] ??
    "ERROR"
  );
}

export const badRequest = (message, details) => new HttpError(400, message, "BAD_REQUEST", details);
export const unauthorized = (message = "Please sign in.") => new HttpError(401, message);
export const forbidden = (message = "You do not have permission for this action.", code = "FORBIDDEN") => new HttpError(403, message, code);
export const notFound = (message = "Not found.") => new HttpError(404, message);
export const conflict = (message) => new HttpError(409, message);
