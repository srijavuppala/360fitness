import { Router } from "express";
import { uid, type AppContext } from "../context.ts";
import type { Queries } from "../queries.ts";
import * as v from "../validation.ts";

/** Daily calorie and macro goals, and the plan they were worked out from. */
export function goalsRoutes(ctx: AppContext, q: Queries) {
  const { db, seal, sealOrNull, stamp, auth } = ctx;
  const router = Router();

  router.get("/goals", auth, (req, res) => {
    res.json(q.getGoals(uid(req)));
  });

  router.put("/goals", auth, (req, res) => {
    const g = v.goalsBody.parse(req.body);
    db.prepare(
      `INSERT INTO goals (user_id, kcal, protein_g, carbs_g, fat_g, workouts_per_week, note, plan_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET kcal = excluded.kcal, protein_g = excluded.protein_g,
         carbs_g = excluded.carbs_g, fat_g = excluded.fat_g,
         workouts_per_week = excluded.workouts_per_week, note = excluded.note,
         plan_json = excluded.plan_json, updated_at = excluded.updated_at`,
    ).run(
      uid(req),
      g.kcal,
      g.proteinG,
      g.carbsG,
      g.fatG,
      g.workoutsPerWeek,
      sealOrNull(g.note),
      g.plan ? seal(JSON.stringify(g.plan)) : null,
      stamp(),
    );
    res.json(q.getGoals(uid(req)));
  });

  /** One day's totals against the goals, plus the week (Today and Diary). */
  router.get("/summary", auth, (req, res) => {
    const { date } = v.dateQuery.parse(req.query);
    res.json(q.summaryFor(uid(req), date));
  });

  return router;
}
