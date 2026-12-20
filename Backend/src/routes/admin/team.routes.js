import { fromNodeHeaders } from "better-auth/node";
import { Router } from "express";
import { STAFF_TABLES, createStaffAccount, revokeAllSessions } from "../../auth/index.js";
import { query } from "../../config/db.js";
import { isValidId } from "../../db/model.js";
import { validate } from "../../middleware/validate.js";
import { audit } from "../../services/audit.service.js";
import { canManage, permissionsFor } from "../../services/permissions.js";
import { strongTempPassword } from "../../utils/crypto.js";
import { badRequest, forbidden, notFound } from "../../utils/http.js";
import { changePasswordSchema, inviteStaffSchema, updateStaffSchema } from "../../validators/admin.js";

const STAFF = `public.${STAFF_TABLES.user}`;
const toStaff = (doc) => ({ id: doc.id, email: doc.email, name: doc.name, role: doc.role, status: doc.status, twoFactorEnabled: Boolean(doc.twoFactorEnabled), mustChangePassword: Boolean(doc.mustChangePassword), invitedBy: doc.invitedBy ?? "", createdAt: doc.createdAt });

export function teamRoutes({ adminAuth, staff }) {
  const router = Router();

  /* ----------------------------- own account ------------------------------ */
  router.get("/me", staff(), (req, res) => res.json({ data: { ...req.staff, permissions: permissionsFor(req.staff.role) } }));

  router.post("/me/password", staff(), validate(changePasswordSchema), async (req, res) => {
    const { currentPassword, newPassword } = req.valid.body;
    if (currentPassword === newPassword) throw badRequest("Choose a new password, not the current one.");
    const { headers } = await adminAuth.api
      .changePassword({ body: { currentPassword, newPassword, revokeOtherSessions: true }, headers: fromNodeHeaders(req.headers), returnHeaders: true })
      .catch((err) => {
        // Better Auth throws its own APIError for a wrong current password; without this it surfaced as a 500.
        if (err?.body?.code === "INVALID_PASSWORD") throw badRequest("Your current password is incorrect.", { fields: { currentPassword: "Your current password is incorrect." } });
        throw err;
      });
    // Better Auth issues a fresh session cookie when other sessions are revoked; pass it on.
    const cookies = headers.getSetCookie?.() ?? [];
    if (cookies.length) res.append("set-cookie", cookies);
    const ctx = await adminAuth.$context;
    await ctx.internalAdapter.updateUser(req.staff.id, { mustChangePassword: false });
    await audit({ actor: req.staff, action: "auth.password_changed", entity: "staff", entityId: req.staff.id, summary: "Password changed; other sessions revoked" });
    res.json({ data: { ok: true } });
  });

  /* -------------------------------- team ---------------------------------- */
  router.get("/team", staff("team:write"), async (_req, res) => {
    const docs = await query(`select * from ${STAFF} order by "createdAt"`);
    res.json({ data: docs.map(toStaff) });
  });

  router.post("/team", staff("team:write"), validate(inviteStaffSchema), async (req, res) => {
    const { email, name, role } = req.valid.body;
    if (!canManage(req.staff.role, role)) throw forbidden("You can only invite roles below your own.");
    const password = strongTempPassword();
    const user = await createStaffAccount(adminAuth, { email, name, role, password, invitedBy: req.staff.email });
    await audit({ actor: req.staff, action: "team.invite", entity: "staff", entityId: user.id, summary: `Invited ${email} as ${role}` });
    res.status(201).json({ data: { id: user.id, email, name, role, temporaryPassword: password, note: "Share this password securely. It is shown once. The user must change it and set up 2FA at first sign-in." } });
  });

  async function loadTarget(id) {
    if (!isValidId(id)) throw badRequest("Invalid staff id.");
    const [doc] = await query(`select * from ${STAFF} where id = $1`, [id]);
    if (!doc) throw notFound("Staff account not found.");
    return toStaff(doc);
  }

  router.patch("/team/:id", staff("team:write"), validate(updateStaffSchema), async (req, res) => {
    const target = await loadTarget(req.params.id);
    const { role, status } = req.valid.body;
    if (target.id === req.staff.id) throw badRequest("You cannot change your own role or status.");
    if (!canManage(req.staff.role, target.role)) throw forbidden("You can only manage staff ranked below you.");
    if (role && !canManage(req.staff.role, role)) throw forbidden("You can only assign roles below your own.");
    const losingSuper = target.role === "SUPER_ADMIN" && ((role && role !== "SUPER_ADMIN") || status === "disabled");
    if (losingSuper) {
      const supers = await query(`select id from ${STAFF} where role = 'SUPER_ADMIN' and status = 'active'`);
      if (supers.length <= 1) throw badRequest("At least one active super admin must remain.");
    }
    const ctx = await adminAuth.$context;
    await ctx.internalAdapter.updateUser(target.id, { ...(role ? { role } : {}), ...(status ? { status } : {}) });
    if (status === "disabled" || role) await revokeAllSessions(adminAuth, target.id);
    await audit({ actor: req.staff, action: "team.update", entity: "staff", entityId: target.id, summary: `Updated ${target.email}: role ${role ?? target.role}, status ${status ?? target.status}` });
    res.json({ data: await loadTarget(target.id) });
  });

  router.post("/team/:id/revoke-sessions", staff("team:write"), async (req, res) => {
    const target = await loadTarget(req.params.id);
    if (target.id !== req.staff.id && !canManage(req.staff.role, target.role)) throw forbidden("You can only manage staff ranked below you.");
    await revokeAllSessions(adminAuth, target.id);
    await audit({ actor: req.staff, action: "team.revoke_sessions", entity: "staff", entityId: target.id, summary: `Revoked all sessions for ${target.email}` });
    res.json({ data: { ok: true } });
  });

  /** Super admin only: reset a staff member's 2FA (they must set it up again at next sign-in). */
  router.post("/team/:id/reset-2fa", staff("team:write"), async (req, res) => {
    if (req.staff.role !== "SUPER_ADMIN") throw forbidden("Only a super admin can reset two-factor authentication.");
    const target = await loadTarget(req.params.id);
    const ctx = await adminAuth.$context;
    await query(`delete from public.${STAFF_TABLES.twoFactor} where "userId" = $1`, [target.id]);
    await ctx.internalAdapter.updateUser(target.id, { twoFactorEnabled: false });
    await revokeAllSessions(adminAuth, target.id);
    await audit({ actor: req.staff, action: "team.reset_2fa", entity: "staff", entityId: target.id, summary: `Reset 2FA for ${target.email}` });
    res.json({ data: { ok: true } });
  });

  return router;
}
