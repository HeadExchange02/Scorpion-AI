import { Router } from "express";
import { CUSTOMER_TABLES } from "../../auth/index.js";
import { query } from "../../config/db.js";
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
      query('select status as "_id", count(*)::int as total from public.leads where deleted_at is null and not is_test group by status'),
      query(`select to_char(created_at at time zone 'UTC', 'YYYY-MM-DD') as "_id", count(*)::int as total from public.leads where deleted_at is null and not is_test and created_at >= $1 group by 1 order by 1`, [since30]),
      query(`select count(*)::int as total from public.${CUSTOMER_TABLES.user}`).then(([row]) => row.total),
      Entitlement.countDocuments({ status: "active", startsAt: { $lte: now }, $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }] }),
      Agent.countDocuments({ deletedAt: null, status: "published", availability: "available" }),
      AgentRun.countDocuments({ createdAt: { $gte: since30 }, source: { $ne: "admin_test" } }),
      query(`select status as "_id", count(*)::int as total from public.agent_runs where created_at >= $1 and source <> 'admin_test' group by status`, [since30]),
    ]);
    res.json({ data: { leads: { total: leadsTotal, new: leadsNew, last30Days: leads30, byStatus: leadsByStatus, byDay: leadsByDay }, customers: { total: customers, activeAccess }, agents: { live: agentsLive, runsLast30Days: runs30, runsByStatus } } });
  });

  return router;
}
