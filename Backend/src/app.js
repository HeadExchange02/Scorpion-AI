import cors from "cors";
import express from "express";
import helmet from "helmet";
import { toNodeHandler } from "better-auth/node";
import { BLOCKED_ADMIN_AUTH_PATHS } from "./auth/index.js";
import { getEnv } from "./config/env.js";
import { errorHandler, notFoundHandler } from "./middleware/error.js";
import { apiLimiter } from "./middleware/rateLimit.js";
import { adminRoutes } from "./routes/admin/index.js";
import { customerRoutes } from "./routes/customer.routes.js";
import { hooksRoutes } from "./routes/hooks.routes.js";
import { paymentsRoutes } from "./routes/payments.routes.js";
import { publicRoutes } from "./routes/public.routes.js";

/**
 * Builds the Express app. Auth instances are passed in (created after the DB
 * connects) so tests can build the app against an in-memory database.
 */
export function createApp({ customerAuth, adminAuth }) {
  const env = getEnv();
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", env.TRUST_PROXY_HOPS);
  app.use(helmet({ crossOriginResourcePolicy: { policy: "same-site" }, contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } } }));
  app.use(
    cors({
      origin: (origin, callback) => callback(null, !origin || env.corsOrigins.includes(origin)),
      credentials: true,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["content-type", "authorization", "x-requested-with"],
      maxAge: 600,
    }),
  );
  app.use("/api", apiLimiter());

  // Auth handlers must see the raw body, so they are mounted before express.json().
  app.use((req, res, next) => {
    if (BLOCKED_ADMIN_AUTH_PATHS.includes(req.path)) {
      return res.status(403).json({ error: { code: "FORBIDDEN", message: "This action is not allowed for staff accounts." } });
    }
    next();
  });
  app.all("/api/auth/{*any}", toNodeHandler(customerAuth));
  app.all("/api/admin-auth/{*any}", toNodeHandler(adminAuth));

  app.use("/api/hooks", hooksRoutes());
  app.use(
    express.json({
      limit: "512kb",
      // Binance Pay webhooks are signed over the exact bytes received.
      verify: (req, _res, buf) => {
        if (req.originalUrl.startsWith("/api/payments/binance/webhook")) req.rawBody = buf.toString("utf8");
      },
    }),
  );

  app.use("/api", publicRoutes());
  app.use("/api", customerRoutes({ customerAuth }));
  app.use("/api", paymentsRoutes({ customerAuth }));
  app.use("/api/admin", adminRoutes({ adminAuth, customerAuth }));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
