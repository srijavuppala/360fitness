import { Router } from "express";
import { uid, type AppContext } from "../context.ts";
import type { Queries } from "../queries.ts";
import * as v from "../validation.ts";

/**
 * The health conditions a person chooses to share, so the app can tell when
 * a general nutrition estimate may not suit them. Owner only: clinicians and
 * admins have no route to it. Stored sealed, written to the audit log like
 * every signed-in request (route and ids only), and deleted with the account.
 */
export function healthRoutes(ctx: AppContext, q: Queries) {
  const { db, seal, stamp, auth } = ctx;
  const router = Router();

  router.get("/me/health", auth, (req, res) => {
    res.json(q.getHealth(uid(req)));
  });

  router.put("/me/health", auth, (req, res) => {
    const body = v.healthBody.parse(req.body);
    const now = stamp();
    const data = seal(
      JSON.stringify({
        conditions: body.conditions,
        conditionOther: body.conditionOther ?? null,
      }),
    );
    // The first save records consent; later saves keep that date.
    db.prepare(
      `INSERT INTO health_profiles (user_id, data, consent_given_at, updated_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`,
    ).run(uid(req), data, now, now);
    res.json(q.getHealth(uid(req)));
  });

  /** Removes every health answer. Goals, meals and workouts stay. */
  router.delete("/me/health", auth, (req, res) => {
    db.prepare("DELETE FROM health_profiles WHERE user_id = ?").run(uid(req));
    res.status(204).end();
  });

  return router;
}
