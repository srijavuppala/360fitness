import { readFileSync } from "node:fs";
import cors from "cors";
import express, {
  type NextFunction,
  type Request,
  type Response,
} from "express";
import helmet from "helmet";
import { ZodError } from "zod";
import { buildContext, type AppOptions } from "./context.ts";
import type { DB } from "./db.ts";
import { queries } from "./queries.ts";
import { accountRoutes } from "./routes/account.ts";
import { adminRoutes } from "./routes/admin.ts";
import { authRoutes } from "./routes/auth.ts";
import { clinicianRoutes } from "./routes/clinician.ts";
import { goalsRoutes } from "./routes/goals.ts";
import { healthRoutes } from "./routes/health.ts";
import { mealRoutes } from "./routes/meals.ts";
import { workoutLogRoutes } from "./routes/workoutLogs.ts";
import { workoutRoutes } from "./routes/workouts.ts";

export type { AppOptions } from "./context.ts";

/** The API's version, from package.json, shown by /health and /. */
export const API_VERSION: string = JSON.parse(
  readFileSync(new URL("../package.json", import.meta.url), "utf8"),
).version;
export { DEFAULT_GOALS } from "./mappers.ts";
export { weekOf } from "./queries.ts";

/**
 * Builds the API: security headers and limits first, then one router per
 * area (see src/routes), then the shared 404 and error answers.
 */
export function createApp(db: DB, options: AppOptions = {}) {
  const ctx = buildContext(db, options);
  const q = queries(ctx);

  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", options.trustProxy ?? "loopback");
  app.use(helmet());
  if (options.requireHttps)
    app.use((req, res, next) => {
      if (req.secure || req.path === "/health") return next();
      res.status(403).json({ error: "Please use https." });
    });
  app.use(
    cors(
      options.corsOrigins?.length ? { origin: options.corsOrigins } : undefined,
    ),
  );
  app.use(express.json({ limit: "100kb" }));

  // Liveness and readiness in one: answers 503 when the database can't be
  // read, so Docker and hosting health checks restart a broken server.
  // It says nothing about any account, so it needs no sign-in.
  app.get("/health", (_req, res) => {
    let database = "ok";
    try {
      db.prepare("SELECT 1").get();
    } catch {
      database = "unavailable";
    }
    const ok = database === "ok";
    res.status(ok ? 200 : 503).json({
      ok,
      status: ok ? "healthy" : "unhealthy",
      database,
      version: API_VERSION,
      timestamp: new Date().toISOString(),
    });
  });

  // What this server is, for people and tools poking at it.
  app.get("/", (_req, res) => {
    res.json({
      name: "360 Fitness API",
      version: API_VERSION,
      health: "/health",
    });
  });

  app.use(authRoutes(ctx));
  app.use(accountRoutes(ctx, q));
  app.use(clinicianRoutes(ctx, q));
  app.use(adminRoutes(ctx));
  app.use(goalsRoutes(ctx, q));
  app.use(healthRoutes(ctx, q));
  app.use(mealRoutes(ctx, q));
  app.use(workoutRoutes(ctx));
  app.use(workoutLogRoutes(ctx));

  app.use((_req, res) => {
    res.status(404).json({ error: "Not found." });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof ZodError) {
      res.status(400).json({
        error: "Please check the highlighted fields.",
        fields: Object.fromEntries(
          err.issues.map((i) => [i.path.join(".") || "body", i.message]),
        ),
      });
      return;
    }
    const status = (err as { status?: number }).status;
    if (status && status >= 400 && status < 500) {
      res.status(status).json({ error: "That request could not be read." });
      return;
    }
    // Log what failed, not the request: bodies can hold health data.
    console.error(err instanceof Error ? (err.stack ?? err.message) : err);
    res.status(500).json({ error: "Something went wrong on our side." });
  });

  return app;
}
