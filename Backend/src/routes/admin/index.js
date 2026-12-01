import { Router } from "express";
import { requireStaff } from "../../middleware/auth.js";
import { revalidateOnContentWrite } from "../../services/revalidate.service.js";
import { accessRoutes } from "./access.routes.js";
import { agentsRoutes } from "./agents.routes.js";
import { contentRoutes } from "./content.routes.js";
import { leadsRoutes } from "./leads.routes.js";
import { systemRoutes } from "./system.routes.js";
import { teamRoutes } from "./team.routes.js";

/** All admin APIs. Every route goes through requireStaff (session + MFA + permission). */
export function adminRoutes({ adminAuth, customerAuth }) {
  const router = Router();
  const staff = (permission) => requireStaff(adminAuth, permission);
  router.use((_req, res, next) => {
    res.set({ "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" });
    next();
  });
  router.use(revalidateOnContentWrite);
  const deps = { adminAuth, customerAuth, staff };
  router.use(teamRoutes(deps));
  router.use(contentRoutes(deps));
  router.use(leadsRoutes(deps));
  router.use(agentsRoutes(deps));
  router.use(accessRoutes(deps));
  router.use(systemRoutes(deps));
  return router;
}
