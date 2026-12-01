import { badRequest } from "../utils/http.js";

/** Validates req[part] with a Zod schema and replaces it with the parsed value (stored on req.valid). */
export function validate(schema, part = "body") {
  return (req, _res, next) => {
    const result = schema.safeParse(req[part] ?? {});
    if (!result.success) {
      const fields = {};
      for (const issue of result.error.issues) {
        const key = issue.path.join(".") || "form";
        if (!fields[key]) fields[key] = issue.message;
      }
      return next(badRequest("Please check the highlighted fields.", { fields }));
    }
    req.valid = { ...(req.valid ?? {}), [part]: result.data };
    next();
  };
}
