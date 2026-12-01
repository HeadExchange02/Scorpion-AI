import { getEnv } from "../config/env.js";
import { Consent, LEAD_STATUSES, Lead, LeadActivity } from "../models/index.js";
import { notFound } from "../utils/http.js";
import { toCsv } from "../utils/csv.js";
import { audit } from "./audit.service.js";
import { postToN8n } from "./n8n.service.js";

/** Best-effort notification. The lead is already saved; failures never reach the visitor. */
export async function notifyNewLead(lead) {
  const url = getEnv().N8N_LEAD_WEBHOOK_URL;
  if (!url) return { status: "not_configured", detail: "No webhook configured. Lead saved to the inbox only." };
  try {
    const result = await postToN8n(
      url,
      {
        event: "lead.created",
        site: "scorpion-ai",
        notifyTo: getEnv().LEAD_NOTIFICATION_EMAIL || null,
        lead: { id: String(lead._id), name: lead.name, email: lead.email, phone: lead.phone, company: lead.company, service: lead.service, agentSlug: lead.agentSlug, budget: lead.budget, message: lead.message, locale: lead.locale, source: lead.source, createdAt: lead.createdAt },
      },
      { timeoutMs: 5000 },
    );
    return result.ok ? { status: "sent", detail: "Delivered to the notification webhook." } : { status: "failed", detail: `Webhook returned ${result.status}.` };
  } catch (error) {
    return { status: "failed", detail: String(error.message ?? "Webhook error").slice(0, 200) };
  }
}

export async function createLead(data, { ipHash, userAgent }) {
  const lead = await Lead.create({ ...data, consent: true, consentAt: new Date(), ipHash, userAgent, notificationStatus: "pending" });
  await Consent.create({ leadId: lead._id, kind: data.source || "contact_form", granted: true });
  await audit({ actorType: "public", actor: { email: data.email }, action: "lead.created", entity: "lead", entityId: lead._id, summary: `Public enquiry (${data.source}) from ${data.name}`, ipHash });
  const result = await notifyNewLead(lead);
  await Lead.updateOne({ _id: lead._id }, { notificationStatus: result.status, notificationDetail: result.detail });
  return lead;
}

function leadFilter({ q, status, includeTest = true }) {
  const filter = { deletedAt: null };
  if (status && LEAD_STATUSES.includes(status)) filter.status = status;
  if (!includeTest) filter.isTest = false;
  if (q) {
    const pattern = new RegExp(String(q).replace(/[.*+?^${}()|[\]\\]/g, "\\$&").slice(0, 100), "i");
    filter.$or = [{ name: pattern }, { email: pattern }, { company: pattern }, { message: pattern }];
  }
  return filter;
}

export async function listLeads({ q, status, page = 1, limit = 25 }) {
  const filter = leadFilter({ q, status });
  const safeLimit = Math.min(Math.max(Number(limit) || 25, 1), 100);
  const safePage = Math.max(Number(page) || 1, 1);
  const [items, total] = await Promise.all([
    Lead.find(filter).sort({ createdAt: -1 }).skip((safePage - 1) * safeLimit).limit(safeLimit).lean(),
    Lead.countDocuments(filter),
  ]);
  return { items, total, page: safePage, limit: safeLimit };
}

export async function getLead(id) {
  const lead = await Lead.findOne({ _id: id, deletedAt: null }).lean();
  if (!lead) throw notFound("Lead not found.");
  const activities = await LeadActivity.find({ leadId: id }).sort({ createdAt: -1 }).limit(100).lean();
  return { ...lead, activities };
}

export async function updateLead(id, { status, note, ownerId }, actor) {
  const lead = await Lead.findOne({ _id: id, deletedAt: null });
  if (!lead) throw notFound("Lead not found.");
  const previous = lead.status;
  if (status) lead.status = status;
  if (note) lead.notes = note;
  if (ownerId !== undefined) lead.ownerId = ownerId;
  await lead.save();
  if (status && status !== previous) await LeadActivity.create({ leadId: lead._id, type: "status", note: `Status changed from ${previous} to ${status}`, staffId: actor.id, staffEmail: actor.email });
  if (note) await LeadActivity.create({ leadId: lead._id, type: "note", note, staffId: actor.id, staffEmail: actor.email });
  await audit({ actor, action: "lead.update", entity: "lead", entityId: lead._id, summary: `Lead ${lead.name} updated${status ? ` to ${status}` : ""}${note ? " with a note" : ""}` });
  return lead;
}

export async function deleteLead(id, actor) {
  const lead = await Lead.findOneAndUpdate({ _id: id, deletedAt: null }, { deletedAt: new Date() });
  if (!lead) throw notFound("Lead not found.");
  await audit({ actor, action: "lead.delete", entity: "lead", entityId: id, summary: `Lead ${lead.name} archived` });
}

export async function exportLeadsCsv({ q, status }, actor) {
  const rows = await Lead.find(leadFilter({ q, status })).sort({ createdAt: -1 }).limit(10_000).lean();
  await audit({ actor, action: "lead.export", entity: "lead", summary: `Exported ${rows.length} leads to CSV` });
  return toCsv(
    ["id", "created_at", "name", "email", "phone", "company", "service", "agent_slug", "budget", "status", "locale", "source", "notification_status", "consent", "consent_at", "notes", "message"],
    rows.map((row) => [row._id, row.createdAt, row.name, row.email, row.phone, row.company, row.service, row.agentSlug, row.budget, row.status, row.locale, row.source, row.notificationStatus, row.consent ? "yes" : "no", row.consentAt, row.notes, row.message]),
  );
}
