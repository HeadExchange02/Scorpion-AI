import mongoose from "mongoose";
import { z } from "zod";

export const text = (max = 240) => z.string().trim().max(max);
export const localized = (max = 240) => z.object({ en: text(max).default(""), bn: text(max).default("") });
export const localizedList = (maxItems = 30, max = 240) => z.object({ en: z.array(text(max)).max(maxItems).default([]), bn: z.array(text(max)).max(maxItems).default([]) });

/** Only https, mailto, tel or a same-site path. Blocks javascript:, data:, protocol-relative URLs. */
export const safeUrl = (max = 1000) =>
  z
    .string()
    .trim()
    .max(max)
    .refine((value) => value === "" || /^https:\/\/[^\s]+$/i.test(value) || /^(mailto|tel):[^\s]+$/i.test(value) || (/^\/(?!\/)[^\s]*$/.test(value)), "Use an https:// link, mailto:, tel: or a path starting with /.");

export const httpsUrl = (max = 1000) => z.string().trim().max(max).refine((value) => value === "" || /^https:\/\/[^\s]+$/i.test(value), "Use an https:// link.");

export const slug = z
  .string()
  .trim()
  .toLowerCase()
  .min(1)
  .max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and dashes.");

export const objectId = z.string().refine((value) => mongoose.isValidObjectId(value), "Invalid id.");
export const status = z.enum(["draft", "published"]);
export const seo = z.object({ title: localized(200).default({ en: "", bn: "" }), description: localized(400).default({ en: "", bn: "" }) });
export const money = z.object({ amount: z.coerce.number().int().min(0).max(1_000_000_000), currency: z.string().trim().toUpperCase().regex(/^[A-Z]{3,5}$/, "Use a 3 to 5 letter currency code").default("BDT") });
export const isoDate = z.union([z.iso.datetime({ offset: true }), z.iso.date(), z.null()]);
export const pagination = z.object({ page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(25), q: text(100).optional(), status: z.string().max(40).optional() });

/**
 * Partial schema for PATCH updates: every field optional and defaults removed,
 * so an update never silently resets fields (e.g. status back to "draft").
 */
export function updateSchema(schema) {
  const shape = {};
  for (const [key, field] of Object.entries(schema.shape)) {
    shape[key] = (field instanceof z.ZodDefault ? field.removeDefault() : field).optional();
  }
  return z.object(shape);
}
