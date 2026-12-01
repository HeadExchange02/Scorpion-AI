import mongoose from "mongoose";
import { Agent, ContentVersion, Page, SiteSettings, publishedFilter } from "../models/index.js";
import { badRequest, notFound } from "../utils/http.js";
import { publicAgent } from "./agents.service.js";
import { audit } from "./audit.service.js";
import { getCollection, titleOf } from "./collections.js";

/* ---------------------------------- public --------------------------------- */

export async function getSettings() {
  const settings = await SiteSettings.findOne({ key: "site" }).lean();
  return settings ?? (await SiteSettings.create({ key: "site" })).toObject();
}

/** Published page with only published + visible sections. */
export async function getPublicPage(slug) {
  const page = await Page.findOne({ slug, ...publishedFilter() }).select("-createdBy -updatedBy -deletedAt -__v").lean();
  if (!page) throw notFound("Page not found.");
  return { ...page, sections: (page.sections ?? []).filter((section) => section.visible && section.status === "published") };
}

export async function listPublic(collectionKey, { limit = 100, featured } = {}) {
  const config = getCollection(collectionKey);
  if (!config) throw notFound("Unknown collection.");
  const filter = publishedFilter();
  if (featured !== undefined && collectionKey === "portfolio") filter.featured = featured;
  const sort = collectionKey === "posts" ? { publishedAt: -1, createdAt: -1 } : { position: 1, createdAt: 1 };
  return config.model.find(filter).sort(sort).limit(Math.min(limit, 200)).select("-createdBy -updatedBy -deletedAt -__v").lean();
}

export async function getPublicItem(collectionKey, slug) {
  const config = getCollection(collectionKey);
  if (!config?.hasSlug) throw notFound("Unknown collection.");
  const item = await config.model.findOne({ slug, ...publishedFilter() }).select("-createdBy -updatedBy -deletedAt -__v").lean();
  if (!item) throw notFound();
  return item;
}

export async function listPublicAgents() {
  const agents = await Agent.find({ status: "published", deletedAt: null }).sort({ position: 1, createdAt: 1 }).lean();
  return agents.map(publicAgent);
}

export async function getPublicAgent(slug) {
  const agent = await Agent.findOne({ slug, status: "published", deletedAt: null }).lean();
  if (!agent) throw notFound("Agent not found.");
  return publicAgent(agent);
}

/* ---------------------------------- admin ---------------------------------- */

async function nextPosition(model) {
  const last = await model.findOne({ deletedAt: null }).sort({ position: -1 }).select("position").lean();
  return (last?.position ?? -1) + 1;
}

export function assertCanPublish(staffCan, data, current) {
  const publishing = data.status === "published" && current?.status !== "published";
  if (publishing && !staffCan("content:publish")) {
    const error = badRequest("Your role can save drafts but not publish. Ask a manager or admin to publish.");
    error.status = 403;
    error.code = "PUBLISH_NOT_ALLOWED";
    throw error;
  }
}

export async function adminList(config, { q, status, page = 1, limit = 50 }) {
  const filter = { deletedAt: null };
  if (status === "draft" || status === "published") filter.status = status;
  if (q) {
    const pattern = new RegExp(String(q).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ slug: pattern }, { [`${config.titleField}.en`]: pattern }, { [config.titleField]: pattern }];
  }
  const [items, total] = await Promise.all([
    config.model.find(filter).sort({ position: 1, createdAt: 1 }).skip((page - 1) * limit).limit(limit).lean(),
    config.model.countDocuments(filter),
  ]);
  return { items, total, page, limit };
}

export async function adminGet(config, id) {
  if (!mongoose.isValidObjectId(id)) throw badRequest("Invalid id.");
  const doc = await config.model.findOne({ _id: id, deletedAt: null }).lean();
  if (!doc) throw notFound();
  return doc;
}

export async function adminCreate(config, key, data, actor) {
  const doc = await config.model.create({ ...data, position: data.position ?? (await nextPosition(config.model)), createdBy: actor.email, updatedBy: actor.email });
  await audit({ actor, action: "content.create", entity: key, entityId: doc._id, summary: `${config.label}: created "${titleOf(config, doc)}" (${doc.status})` });
  return doc;
}

export async function adminUpdate(config, key, id, data, actor) {
  const doc = await config.model.findOne({ _id: id, deletedAt: null });
  if (!doc) throw notFound();
  doc.set({ ...data, updatedBy: actor.email });
  await doc.save();
  await audit({ actor, action: "content.update", entity: key, entityId: doc._id, summary: `${config.label}: updated "${titleOf(config, doc)}" (${doc.status})` });
  return doc;
}

export async function adminSoftDelete(config, key, id, actor) {
  const doc = await config.model.findOneAndUpdate({ _id: id, deletedAt: null }, { deletedAt: new Date(), updatedBy: actor.email });
  if (!doc) throw notFound();
  await audit({ actor, action: "content.delete", entity: key, entityId: id, summary: `${config.label}: archived "${titleOf(config, doc)}"` });
}

export async function adminDuplicate(config, key, id, actor) {
  const source = await adminGet(config, id);
  const { _id, createdAt, updatedAt, __v, ...rest } = source;
  void _id; void createdAt; void updatedAt; void __v;
  const copy = { ...rest, status: "draft", position: await nextPosition(config.model), createdBy: actor.email, updatedBy: actor.email };
  if (config.hasSlug) copy.slug = `${source.slug}-copy-${Date.now().toString(36)}`;
  const doc = await config.model.create(copy);
  await audit({ actor, action: "content.duplicate", entity: key, entityId: doc._id, summary: `${config.label}: duplicated "${titleOf(config, source)}"` });
  return doc;
}

/** Swap position with the neighbour among non-deleted items. */
export async function adminMove(model, id, direction) {
  const items = await model.find({ deletedAt: null }).sort({ position: 1, createdAt: 1 }).select("_id position").lean();
  const index = items.findIndex((item) => String(item._id) === String(id));
  if (index < 0) throw notFound();
  const target = direction === "up" ? index - 1 : index + 1;
  if (target < 0 || target >= items.length) return;
  // Normalise positions first so equal positions still swap correctly.
  const ordered = items.map((item, i) => ({ ...item, position: i }));
  [ordered[index], ordered[target]] = [ordered[target], ordered[index]];
  await model.bulkWrite(ordered.map((item, i) => ({ updateOne: { filter: { _id: item._id }, update: { position: i } } })));
}

/* ------------------------------ pages & sections --------------------------- */

export async function snapshotPage(page, label, actor) {
  const doc = page.toObject ? page.toObject() : page;
  return ContentVersion.create({ entity: "page", entityId: doc._id, label, snapshot: { title: doc.title, intro: doc.intro, body: doc.body, seo: doc.seo, sections: doc.sections }, createdBy: actor?.email ?? null });
}

export async function restorePageVersion(versionId, actor) {
  if (!mongoose.isValidObjectId(versionId)) throw badRequest("Invalid version.");
  const version = await ContentVersion.findById(versionId).lean();
  if (!version || version.entity !== "page") throw notFound("Version not found.");
  const page = await Page.findOne({ _id: version.entityId, deletedAt: null });
  if (!page) throw notFound("Page not found.");
  await snapshotPage(page, "Before restore", actor);
  page.set({ ...version.snapshot });
  await page.save();
  await audit({ actor, action: "page.restore", entity: "page", entityId: page._id, summary: `Restored page "${page.slug}" to version from ${version.createdAt.toISOString()}` });
  return page;
}
