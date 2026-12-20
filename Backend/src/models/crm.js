import { defineModel } from "../db/model.js";

export const LEAD_STATUSES = ["NEW", "CONTACTED", "QUALIFIED", "PROPOSAL", "NEGOTIATION", "WON", "LOST"];

export const Lead = defineModel("Lead", "leads", {
  name: "text",
  email: "text",
  phone: "text",
  company: "text",
  service: "text",
  agentSlug: "text",
  budget: "text",
  message: "text",
  locale: "text",
  source: "text",
  status: "text",
  notes: "text",
  ownerId: "text",
  consent: "bool",
  consentAt: "date",
  ipHash: "text",
  userAgent: "text",
  notificationStatus: "text",
  notificationDetail: "text",
  isTest: "bool",
  deletedAt: "date",
});

export const LeadActivity = defineModel("LeadActivity", "lead_activities", { leadId: "uuid", type: "text", note: "text", staffId: "text", staffEmail: "text" }, { updatedAt: false });

export const Consent = defineModel("Consent", "consents", { leadId: "uuid", userId: "text", kind: "text", granted: "bool", policyVersion: "text" }, { updatedAt: false });
