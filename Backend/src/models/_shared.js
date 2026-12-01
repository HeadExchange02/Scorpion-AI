import mongoose from "mongoose";

const { Schema } = mongoose;

/** Bilingual text. Bangla is optional and falls back to English when read. */
export const Localized = new Schema({ en: { type: String, default: "", trim: true }, bn: { type: String, default: "", trim: true } }, { _id: false });
export const LocalizedList = new Schema({ en: { type: [String], default: [] }, bn: { type: [String], default: [] } }, { _id: false });

export const Money = new Schema(
  { amount: { type: Number, default: 0, min: 0 }, currency: { type: String, default: "BDT", uppercase: true, maxlength: 5 } },
  { _id: false },
);

export const Seo = new Schema({ title: { type: Localized, default: () => ({}) }, description: { type: Localized, default: () => ({}) } }, { _id: false });

/**
 * Shared fields for every publishable content document: slug, draft/published
 * status, ordering and soft delete. Public queries must use `publishedFilter`.
 */
export function publishable(schema, { slug = true } = {}) {
  schema.add({
    status: { type: String, enum: ["draft", "published"], default: "draft", index: true },
    position: { type: Number, default: 0, index: true },
    deletedAt: { type: Date, default: null, index: true },
    createdBy: { type: String, default: null },
    updatedBy: { type: String, default: null },
  });
  if (slug) {
    schema.add({ slug: { type: String, required: true, trim: true, lowercase: true, match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/ } });
    schema.index({ slug: 1 }, { unique: true, partialFilterExpression: { deletedAt: null } });
  }
  schema.set("timestamps", true);
  return schema;
}

export const publishedFilter = () => ({ status: "published", deletedAt: null });
export const liveFilter = () => ({ deletedAt: null });

export { Schema };
