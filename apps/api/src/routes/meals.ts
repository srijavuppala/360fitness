import { randomUUID } from "node:crypto";
import { Router, type Request } from "express";
import { uid, type AppContext } from "../context.ts";
import type { Row } from "../mappers.ts";
import { decodeCursor, pageQuery, toPage } from "../pagination.ts";
import type { Queries } from "../queries.ts";
import * as v from "../validation.ts";

/** The meal log: one day's meals, history a page at a time, and edits. */
export function mealRoutes(ctx: AppContext, q: Queries) {
  const { db, seal, stamp, map, auth } = ctx;
  const router = Router();

  router.get("/meals", auth, (req, res) => {
    const { date } = v.dateQuery.parse(req.query);
    res.json(q.mealsOn(uid(req), date));
  });

  /** Every meal ever logged, newest day first, a page at a time. */
  router.get("/meals/history", auth, (req, res) => {
    const { limit, cursor } = pageQuery.parse(req.query);
    const before = cursor ? decodeCursor(cursor, ["s", "s", "s"]) : null;
    const rows = db
      .prepare(
        `SELECT * FROM meals
         WHERE user_id = ? AND (? IS NULL OR (date, created_at, id) < (?, ?, ?))
         ORDER BY date DESC, created_at DESC, id DESC LIMIT ?`,
      )
      .all(
        uid(req),
        before ? 1 : null,
        before?.[0] ?? null,
        before?.[1] ?? null,
        before?.[2] ?? null,
        limit + 1,
      ) as Row[];
    res.json(
      toPage(
        rows,
        limit,
        (r) => [String(r.date), String(r.created_at), String(r.id)],
        map.toMeal,
      ),
    );
  });

  /** The person's most recent distinct foods, for one-tap re-logging. */
  router.get("/meals/recent", auth, (req, res) => {
    // Names are sealed, so the grouping happens here rather than in SQL.
    const rows = db
      .prepare(
        "SELECT * FROM meals WHERE user_id = ? ORDER BY created_at DESC LIMIT 500",
      )
      .all(uid(req)) as Row[];
    const seen = new Set<string>();
    const recent = [];
    for (const row of rows) {
      const meal = map.toMeal(row);
      const key = `${meal.name.toLowerCase()}|${String(meal.kcal)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      recent.push({
        name: meal.name,
        kcal: meal.kcal,
        proteinG: meal.proteinG,
        carbsG: meal.carbsG,
        fatG: meal.fatG,
        foodId: meal.foodId,
        servings: meal.servings,
      });
      if (recent.length === 8) break;
    }
    res.json(recent);
  });

  router.post("/meals", auth, (req, res) => {
    const m = v.mealBody.parse(req.body);
    const id = randomUUID();
    db.prepare(
      `INSERT INTO meals (id, user_id, date, meal_type, name, kcal, protein_g, carbs_g, fat_g, food_id, servings, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      uid(req),
      m.date,
      m.mealType,
      seal(m.name),
      m.kcal,
      m.proteinG ?? null,
      m.carbsG ?? null,
      m.fatG ?? null,
      m.foodId ?? null,
      m.servings ?? null,
      stamp(),
    );
    res
      .status(201)
      .json(
        map.toMeal(
          db.prepare("SELECT * FROM meals WHERE id = ?").get(id) as Row,
        ),
      );
  });

  const ownMeal = (req: Request) =>
    db
      .prepare("SELECT * FROM meals WHERE id = ? AND user_id = ?")
      .get(String(req.params.id), uid(req)) as Row | undefined;

  router.patch("/meals/:id", auth, (req, res) => {
    const current = ownMeal(req);
    if (!current) {
      res.status(404).json({ error: "Meal not found." });
      return;
    }
    const m = { ...map.toMeal(current), ...v.mealPatch.parse(req.body) };
    db.prepare(
      `UPDATE meals SET date = ?, meal_type = ?, name = ?, kcal = ?, protein_g = ?, carbs_g = ?, fat_g = ?,
         food_id = ?, servings = ?
       WHERE id = ? AND user_id = ?`,
    ).run(
      String(m.date),
      String(m.mealType),
      seal(String(m.name)),
      Number(m.kcal),
      (m.proteinG as number | null) ?? null,
      (m.carbsG as number | null) ?? null,
      (m.fatG as number | null) ?? null,
      (m.foodId as string | null) ?? null,
      (m.servings as number | null) ?? null,
      String(current.id),
      uid(req),
    );
    res.json(map.toMeal(ownMeal(req) as Row));
  });

  router.delete("/meals/:id", auth, (req, res) => {
    const result = db
      .prepare("DELETE FROM meals WHERE id = ? AND user_id = ?")
      .run(String(req.params.id), uid(req));
    res.status(result.changes ? 204 : 404).end();
  });

  return router;
}
