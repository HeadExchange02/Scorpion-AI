import mongoose from "mongoose";
import { Schema } from "./_shared.js";

const model = (name, schema) => mongoose.models[name] ?? mongoose.model(name, schema);

export const LEAD_STATUSES = ["NEW", "CONTACTED", "QUALIFIED", "PROPOSAL", "NEGOTIATION", "WON", "LOST"];

const LeadSchema = new Schema(
  {
    name: { type: String, required: true, maxlength: 120 },
    email: { type: String, required: true, lowercase: true, maxlength: 200 },
    phone: { type: String, default: "" },
    company: { type: String, default: "" },
    service: { type: String, default: "" },
    agentSlug: { type: String, default: "" },
    budget: { type: String, default: "" },
    message: { type: String, required: true, maxlength: 4000 },
    locale: { type: String, enum: ["en", "bn"], default: "en" },
    source: { type: String, default: "contact" },
    status: { type: String, enum: LEAD_STATUSES, default: "NEW", index: true },
    notes: { type: String, default: "" },
    ownerId: { type: String, default: null },
    consent: { type: Boolean, default: false },
    consentAt: { type: Date, default: null },
    ipHash: { type: String, default: null, index: true },
    userAgent: { type: String, default: "" },
    notificationStatus: { type: String, enum: ["pending", "sent", "failed", "not_configured"], default: "pending" },
    notificationDetail: { type: String, default: "" },
    isTest: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null, index: true },
  },
  { timestamps: true },
);
LeadSchema.index({ createdAt: -1 });

const LeadActivitySchema = new Schema(
  {
    leadId: { type: Schema.Types.ObjectId, ref: "Lead", required: true, index: true },
    type: { type: String, enum: ["status", "note", "system"], required: true },
    note: { type: String, default: "" },
    staffId: { type: String, default: null },
    staffEmail: { type: String, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

const ConsentSchema = new Schema(
  {
    leadId: { type: Schema.Types.ObjectId, ref: "Lead", default: null },
    userId: { type: String, default: null },
    kind: { type: String, required: true },
    granted: { type: Boolean, default: true },
    policyVersion: { type: String, default: "2026-12" },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export const Lead = model("Lead", LeadSchema);
export const LeadActivity = model("LeadActivity", LeadActivitySchema);
export const Consent = model("Consent", ConsentSchema);
