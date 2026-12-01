import { Router } from "express";
import mongoose from "mongoose";
import { Agent, AgentRun, AuditLog, Entitlement, Lead } from "../../models/index.js";

export function systemRoutes({ staff }) {
  const router = Router();

  router.get("/audit", staff("audit:read"), async (req, res) => {
    const filter = {};
    if (req.query.action) filter.action = String(req.query.action);
    if (req.query.actorId) filter.actorId = String(req.query.actorId);
    res.json({ data: await AuditLog.find(filter).sort({ createdAt: -1 }).limit(Math.min(Number(req.query.limit) || 200, 500)).lean() });
  });

  /** Dashboard numbers: real counts only. */
  router.get("/stats", staff("content:read"), async (_req, res) => {
    const since30 = new Date(Date.now() - 30 * 86_400_000);
    const now = new Date();
    const [leadsTotal, leadsNew, leads30, leadsByStatus, leadsByDay, customers, activeAccess, agentsLive, runs30, runsByStatus] = await Promise.all([
      Lead.countDocuments({ deletedAt: null, isTest: false }),
      Lead.countDocuments({ deletedAt: null, isTest: false, status: "NEW" }),
      Lead.countDocuments({ deletedAt: null, isTest: false, createdAt: { $gte: since30 } }),
      Lead.aggregate([{ $match: { deletedAt: null, isTest: false } }, { $group: { _id: "$status", total: { $sum: 1 } } }]),
      Lead.aggregate([{ $match: { deletedAt: null, isTest: false, createdAt: { $gte: since30 } } }, { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, total: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
      mongoose.connection.db.collection("user").countDocuments({}),
      Entitlement.countDocuments({ status: "active", startsAt: { $lte: now }, $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }] }),
      Agent.countDocuments({ deletedAt: null, status: "published", availability: "available" }),
      AgentRun.countDocuments({ createdAt: { $gte: since30 }, source: { $ne: "admin_test" } }),
      AgentRun.aggregate([{ $match: { createdAt: { $gte: since30 }, source: { $ne: "admin_test" } } }, { $group: { _id: "$status", total: { $sum: 1 } } }]),
    ]);
    res.json({ data: { leads: { total: leadsTotal, new: leadsNew, last30Days: leads30, byStatus: leadsByStatus, byDay: leadsByDay }, customers: { total: customers, activeAccess }, agents: { live: agentsLive, runsLast30Days: runs30, runsByStatus } } });
  });

  return router;
}
