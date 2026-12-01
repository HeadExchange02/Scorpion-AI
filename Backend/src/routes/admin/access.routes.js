import { Router } from "express";
import mongoose from "mongoose";
import { revokeAllSessions } from "../../auth/index.js";
import { validate } from "../../middleware/validate.js";
import { AgentRun, Entitlement, EntitlementEvent, Order } from "../../models/index.js";
import { audit } from "../../services/audit.service.js";
import { approveBinanceOrder, recheckBkashOrder, rejectBinanceOrder } from "../../services/payments.service.js";
import { entitlementState, grantAccess, lockAccess, revokeAccess, setExpiry, unlockAccess } from "../../services/entitlements.service.js";
import { badRequest, notFound } from "../../utils/http.js";
import { pagination } from "../../validators/common.js";
import { customerStatusSchema, expirySchema, grantSchema, orderSchema, reasonSchema, rejectOrderSchema } from "../../validators/admin.js";

const customers = () => mongoose.connection.db.collection("user");
const toCustomer = (doc) => ({ id: String(doc._id), email: doc.email, name: doc.name, phone: doc.phone ?? "", company: doc.company ?? "", status: doc.status ?? "active", emailVerified: Boolean(doc.emailVerified), createdAt: doc.createdAt });

async function findCustomer(id) {
  if (!mongoose.isValidObjectId(id)) throw badRequest("Invalid customer id.");
  const doc = await customers().findOne({ _id: new mongoose.Types.ObjectId(id) });
  if (!doc) throw notFound("Customer not found.");
  return toCustomer(doc);
}

/** Admin: customers, their agent access (grant / lock / unlock / expiry / revoke) and manual orders. */
export function accessRoutes({ customerAuth, staff }) {
  const router = Router();

  /* ------------------------------- customers ------------------------------ */
  router.get("/customers", staff("customers:read"), validate(pagination, "query"), async (req, res) => {
    const { q, page, limit } = req.valid.query;
    const filter = q ? { $or: [{ email: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i") }, { name: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i") }] } : {};
    const [docs, total] = await Promise.all([customers().find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).toArray(), customers().countDocuments(filter)]);
    res.json({ items: docs.map(toCustomer), total, page, limit });
  });

  router.get("/customers/:id", staff("customers:read"), async (req, res) => {
    const customer = await findCustomer(req.params.id);
    const [entitlements, orders, runs] = await Promise.all([
      Entitlement.find({ userId: customer.id }).populate({ path: "agentId", select: "slug name" }).sort({ createdAt: -1 }).lean(),
      Order.find({ userId: customer.id }).sort({ createdAt: -1 }).limit(100).lean(),
      AgentRun.find({ userId: customer.id }).sort({ createdAt: -1 }).limit(50).select("-input -output").lean(),
    ]);
    res.json({ data: { ...customer, entitlements: entitlements.map((item) => ({ ...item, state: entitlementState(item) })), orders, runs } });
  });

  router.patch("/customers/:id/status", staff("customers:write"), validate(customerStatusSchema), async (req, res) => {
    const customer = await findCustomer(req.params.id);
    const ctx = await customerAuth.$context;
    await ctx.internalAdapter.updateUser(customer.id, { status: req.valid.body.status });
    if (req.valid.body.status === "suspended") await revokeAllSessions(customerAuth, customer.id);
    await audit({ actor: req.staff, action: "customer.status", entity: "customer", entityId: customer.id, summary: `${customer.email} set to ${req.valid.body.status}` });
    res.json({ data: await findCustomer(customer.id) });
  });

  /* ------------------------------ entitlements ---------------------------- */
  router.get("/entitlements", staff("customers:read"), async (req, res) => {
    const filter = {};
    if (req.query.agentId && mongoose.isValidObjectId(req.query.agentId)) filter.agentId = req.query.agentId;
    if (req.query.userId) filter.userId = String(req.query.userId);
    const items = await Entitlement.find(filter).populate({ path: "agentId", select: "slug name" }).sort({ updatedAt: -1 }).limit(500).lean();
    // Attach each customer's email/name so the admin app can show who has access.
    const ids = [...new Set(items.map((item) => item.userId))].filter((id) => mongoose.isValidObjectId(id)).map((id) => new mongoose.Types.ObjectId(id));
    const users = ids.length ? await customers().find({ _id: { $in: ids } }, { projection: { email: 1, name: 1 } }).toArray() : [];
    const byId = Object.fromEntries(users.map((user) => [String(user._id), { email: user.email, name: user.name }]));
    res.json({ data: items.map((item) => ({ ...item, state: entitlementState(item), customer: byId[item.userId] ?? null })) });
  });

  router.post("/entitlements", staff("access:write"), validate(grantSchema), async (req, res) => {
    await findCustomer(req.valid.body.userId);
    const entitlement = await grantAccess({ ...req.valid.body, source: "admin", actor: req.staff });
    res.status(201).json({ data: { ...entitlement.toObject(), state: entitlementState(entitlement) } });
  });

  const respond = (res, entitlement) => res.json({ data: { ...entitlement.toObject(), state: entitlementState(entitlement) } });
  router.post("/entitlements/:id/lock", staff("access:write"), validate(reasonSchema), async (req, res) => respond(res, await lockAccess(req.params.id, { ...req.valid.body, actor: req.staff })));
  router.post("/entitlements/:id/unlock", staff("access:write"), validate(reasonSchema), async (req, res) => respond(res, await unlockAccess(req.params.id, { ...req.valid.body, actor: req.staff })));
  router.post("/entitlements/:id/expiry", staff("access:write"), validate(expirySchema), async (req, res) => respond(res, await setExpiry(req.params.id, { ...req.valid.body, actor: req.staff })));
  router.post("/entitlements/:id/revoke", staff("access:write"), validate(reasonSchema), async (req, res) => respond(res, await revokeAccess(req.params.id, { ...req.valid.body, actor: req.staff })));
  router.get("/entitlements/:id/history", staff("customers:read"), async (req, res) => res.json({ data: await EntitlementEvent.find({ entitlementId: req.params.id }).sort({ createdAt: -1 }).limit(200).lean() }));

  /* -------------------------------- orders -------------------------------- */
  router.get("/orders", staff("customers:read"), async (_req, res) => res.json({ data: await Order.find().populate({ path: "agentId", select: "slug name" }).sort({ createdAt: -1 }).limit(500).lean() }));

  router.post("/orders/:id/approve", staff("orders:write"), async (req, res) => res.json({ data: await approveBinanceOrder(req.params.id, req.staff) }));
  router.post("/orders/:id/reject", staff("orders:write"), validate(rejectOrderSchema), async (req, res) => res.json({ data: await rejectBinanceOrder(req.params.id, req.valid.body.reason, req.staff) }));

  router.post("/orders/:id/recheck", staff("orders:write"), async (req, res) => res.json({ data: await recheckBkashOrder(req.params.id, req.staff) }));

  router.post("/orders", staff("orders:write"), validate(orderSchema), async (req, res) => {
    const { grantAccess: shouldGrant, ...data } = req.valid.body;
    await findCustomer(data.userId);
    const order = await Order.create({ ...data, recordedBy: req.staff.email });
    await audit({ actor: req.staff, action: "order.create", entity: "order", entityId: order._id, summary: `Order ${data.amount.amount} ${data.amount.currency} (${data.method}) for user ${data.userId}` });
    let entitlement = null;
    if (shouldGrant && order.status === "paid") {
      entitlement = await grantAccess({ userId: data.userId, agentId: data.agentId, durationDays: data.periodDays ?? undefined, source: "purchase", orderId: order._id, note: `Order ${order._id}`, actor: req.staff });
    }
    res.status(201).json({ data: { order, entitlement } });
  });

  return router;
}
