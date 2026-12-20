import { Router } from "express";
import { isValidId } from "../../db/model.js";
import { validate } from "../../middleware/validate.js";
import { ContentVersion, MediaAsset, Page, SiteSettings } from "../../models/index.js";
import { audit } from "../../services/audit.service.js";
import { getCollection } from "../../services/collections.js";
import { adminCreate, adminDuplicate, adminGet, adminList, adminMove, adminSoftDelete, adminUpdate, assertCanPublish, getSettings, restorePageVersion, snapshotPage } from "../../services/content.service.js";
import { can } from "../../services/permissions.js";
import { badRequest, notFound } from "../../utils/http.js";
import { pagination, updateSchema } from "../../validators/common.js";
import { mediaSchema, moveSchema, pageSchema, sectionOrderSchema, sectionSchema, settingsSchema } from "../../validators/admin.js";

const canFor = (req) => (permission) => can(req.staff.role, permission);

export function contentRoutes({ staff }) {
  const router = Router();

  /* ------------------------------ settings -------------------------------- */
  router.get("/settings", staff("content:read"), async (_req, res) => res.json({ data: await SiteSettings.findOne({ key: "site" }).lean() }));
  router.put("/settings", staff("settings:write"), validate(settingsSchema), async (req, res) => {
    const { _id } = await getSettings(); // creates the row on first use
    const settings = await SiteSettings.findOneAndUpdate({ _id }, { ...req.valid.body, updatedBy: req.staff.email });
    await audit({ actor: req.staff, action: "settings.update", entity: "settings", summary: "Site settings updated" });
    res.json({ data: settings });
  });

  /* ------------------------------- media ---------------------------------- */
  router.get("/media", staff("content:read"), async (_req, res) => res.json({ data: await MediaAsset.find({ deletedAt: null }).sort({ createdAt: -1 }).limit(500).lean() }));
  router.post("/media", staff("media:write"), validate(mediaSchema), async (req, res) => {
    const asset = await MediaAsset.create({ ...req.valid.body, createdBy: req.staff.email });
    await audit({ actor: req.staff, action: "media.create", entity: "media", entityId: asset._id, summary: "Media asset added" });
    res.status(201).json({ data: asset });
  });
  router.delete("/media/:id", staff("media:write"), async (req, res) => {
    const asset = await MediaAsset.findOneAndUpdate({ _id: req.params.id, deletedAt: null }, { deletedAt: new Date() });
    if (!asset) throw notFound();
    await audit({ actor: req.staff, action: "media.delete", entity: "media", entityId: req.params.id, summary: "Media asset archived" });
    res.status(204).end();
  });

  /* --------------------------- pages & sections --------------------------- */
  router.get("/pages", staff("content:read"), async (_req, res) => res.json({ data: await Page.find({ deletedAt: null }).sort({ position: 1 }).select("slug title status updatedAt").lean() }));

  async function loadPage(id) {
    if (!isValidId(id)) throw badRequest("Invalid page id.");
    const page = await Page.findOne({ _id: id, deletedAt: null });
    if (!page) throw notFound("Page not found.");
    return page;
  }

  function sectionIndex(page, sectionId) {
    const index = page.sections.findIndex((item) => item._id === sectionId);
    if (index < 0) throw notFound("Section not found.");
    return index;
  }
  const withoutUndefined = (data) => Object.fromEntries(Object.entries(data).filter(([, value]) => value !== undefined));

  router.get("/pages/:id", staff("content:read"), async (req, res) => res.json({ data: await loadPage(req.params.id) }));
  router.put("/pages/:id", staff("content:write"), validate(pageSchema), async (req, res) => {
    const page = await loadPage(req.params.id);
    assertCanPublish(canFor(req), req.valid.body, page);
    page.set({ ...req.valid.body, updatedBy: req.staff.email });
    await page.save();
    await audit({ actor: req.staff, action: "page.update", entity: "page", entityId: page._id, summary: `Page "${page.slug}" updated` });
    res.json({ data: page });
  });

  router.post("/pages/:id/sections", staff("content:write"), validate(sectionSchema), async (req, res) => {
    const page = await loadPage(req.params.id);
    assertCanPublish(canFor(req), req.valid.body, null);
    page.sections.push({ ...req.valid.body, key: `${req.valid.body.type}-${Date.now().toString(36)}` });
    await page.save();
    await audit({ actor: req.staff, action: "section.create", entity: "page", entityId: page._id, summary: `Added ${req.valid.body.type} section to "${page.slug}"` });
    res.status(201).json({ data: page.sections.at(-1) });
  });

  router.put("/pages/:id/sections/:sectionId", staff("content:write"), validate(sectionSchema), async (req, res) => {
    const page = await loadPage(req.params.id);
    const index = sectionIndex(page, req.params.sectionId);
    assertCanPublish(canFor(req), req.valid.body, page.sections[index]);
    Object.assign(page.sections[index], withoutUndefined(req.valid.body));
    await page.save();
    const section = page.sections[index];
    await audit({ actor: req.staff, action: "section.update", entity: "page", entityId: page._id, summary: `Updated section "${section.name || section.type}" on "${page.slug}" (${section.status})` });
    res.json({ data: section });
  });

  router.post("/pages/:id/sections/:sectionId/duplicate", staff("content:write"), async (req, res) => {
    const page = await loadPage(req.params.id);
    const index = sectionIndex(page, req.params.sectionId);
    const { _id, ...source } = structuredClone(page.sections[index]);
    void _id;
    page.sections.splice(index + 1, 0, { ...source, key: `${source.type}-${Date.now().toString(36)}`, name: `${source.name || source.type} (copy)`, status: "draft" });
    await page.save();
    res.status(201).json({ data: page.sections[index + 1] });
  });

  router.delete("/pages/:id/sections/:sectionId", staff("content:publish"), async (req, res) => {
    const page = await loadPage(req.params.id);
    const index = sectionIndex(page, req.params.sectionId);
    const section = page.sections[index];
    await snapshotPage(page, `Before deleting section ${section.name || section.type}`, req.staff);
    page.sections.splice(index, 1);
    await page.save();
    await audit({ actor: req.staff, action: "section.delete", entity: "page", entityId: page._id, summary: `Deleted a section from "${page.slug}" (snapshot kept)` });
    res.status(204).end();
  });

  router.put("/pages/:id/sections-order", staff("content:write"), validate(sectionOrderSchema), async (req, res) => {
    const page = await loadPage(req.params.id);
    const ids = req.valid.body.order;
    const current = page.sections.map((section) => section._id);
    if (ids.length !== current.length || new Set(ids).size !== ids.length || !ids.every((id) => current.includes(id))) throw badRequest("The new order must include every section exactly once.");
    page.sections = ids.map((id) => page.sections[sectionIndex(page, id)]);
    await page.save();
    res.json({ data: page.sections.map((section) => section._id) });
  });

  router.get("/pages/:id/versions", staff("content:read"), async (req, res) => res.json({ data: await ContentVersion.find({ entity: "page", entityId: req.params.id }).sort({ createdAt: -1 }).limit(50).select("label createdBy createdAt").lean() }));
  router.post("/pages/:id/versions", staff("content:publish"), async (req, res) => {
    const page = await loadPage(req.params.id);
    const version = await snapshotPage(page, String(req.body?.label ?? "Manual snapshot").slice(0, 120), req.staff);
    res.status(201).json({ data: { id: version._id, createdAt: version.createdAt } });
  });
  router.post("/versions/:versionId/restore", staff("content:publish"), async (req, res) => res.json({ data: await restorePageVersion(req.params.versionId, req.staff) }));

  /* ------------------------ generic catalogue CRUD ------------------------ */
  function collection(req) {
    const config = getCollection(req.params.collection);
    if (!config) throw notFound("Unknown collection.");
    return config;
  }

  router.get("/collections/:collection", staff("content:read"), validate(pagination, "query"), async (req, res) => res.json(await adminList(collection(req), req.valid.query)));
  router.get("/collections/:collection/:id", staff("content:read"), async (req, res) => res.json({ data: await adminGet(collection(req), req.params.id) }));

  router.post("/collections/:collection", staff("content:write"), async (req, res) => {
    const config = collection(req);
    const parsed = config.schema.safeParse(req.body ?? {});
    if (!parsed.success) throw badRequest("Please check the highlighted fields.", { fields: Object.fromEntries(parsed.error.issues.map((issue) => [issue.path.join("."), issue.message])) });
    assertCanPublish(canFor(req), parsed.data, null);
    res.status(201).json({ data: await adminCreate(config, req.params.collection, parsed.data, req.staff) });
  });

  router.patch("/collections/:collection/:id", staff("content:write"), async (req, res) => {
    const config = collection(req);
    const parsed = updateSchema(config.schema).safeParse(req.body ?? {});
    if (!parsed.success) throw badRequest("Please check the highlighted fields.", { fields: Object.fromEntries(parsed.error.issues.map((issue) => [issue.path.join("."), issue.message])) });
    const current = await adminGet(config, req.params.id);
    assertCanPublish(canFor(req), parsed.data, current);
    res.json({ data: await adminUpdate(config, req.params.collection, req.params.id, parsed.data, req.staff) });
  });

  router.post("/collections/:collection/:id/duplicate", staff("content:write"), async (req, res) => res.status(201).json({ data: await adminDuplicate(collection(req), req.params.collection, req.params.id, req.staff) }));
  router.post("/collections/:collection/:id/move", staff("content:write"), validate(moveSchema), async (req, res) => {
    await adminMove(collection(req).model, req.params.id, req.valid.body.direction);
    res.json({ data: { ok: true } });
  });
  router.delete("/collections/:collection/:id", staff("content:publish"), async (req, res) => {
    await adminSoftDelete(collection(req), req.params.collection, req.params.id, req.staff);
    res.status(204).end();
  });

  return router;
}
