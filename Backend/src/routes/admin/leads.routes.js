import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import { deleteLead, exportLeadsCsv, getLead, listLeads, updateLead } from "../../services/leads.service.js";
import { pagination } from "../../validators/common.js";
import { leadUpdateSchema } from "../../validators/admin.js";

export function leadsRoutes({ staff }) {
  const router = Router();
  router.get("/leads", staff("leads:read"), validate(pagination, "query"), async (req, res) => res.json(await listLeads(req.valid.query)));
  router.get("/leads/export.csv", staff("leads:export"), async (req, res) => {
    const csv = await exportLeadsCsv({ q: req.query.q, status: req.query.status }, req.staff);
    res.set({ "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="scorpion-leads-${new Date().toISOString().slice(0, 10)}.csv"`, "cache-control": "no-store" }).send(csv);
  });
  router.get("/leads/:id", staff("leads:read"), async (req, res) => res.json({ data: await getLead(req.params.id) }));
  router.patch("/leads/:id", staff("leads:write"), validate(leadUpdateSchema), async (req, res) => res.json({ data: await updateLead(req.params.id, req.valid.body, req.staff) }));
  router.delete("/leads/:id", staff("leads:delete"), async (req, res) => {
    await deleteLead(req.params.id, req.staff);
    res.status(204).end();
  });
  return router;
}
