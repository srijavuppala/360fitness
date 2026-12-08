import { randomUUID } from "node:crypto";
import { Router } from "express";
import { uid, type AppContext } from "../context.ts";
import type { Row } from "../mappers.ts";
import { decodeCursor, pageQuery, toPage } from "../pagination.ts";
import * as v from "../validation.ts";

/** Workouts the person built and saved, newest first. */
export function workoutRoutes(ctx: AppContext) {
  const { db, seal, stamp, map, auth } = ctx;
  const router = Router();

  const findOwn = (id: string, userId: string) =>
    db
      .prepare("SELECT * FROM workouts WHERE id = ? AND user_id = ?")
      .get(id, userId) as Row | undefined;

  router.get("/workouts", auth, (req, res) => {
    const { limit, cursor } = pageQuery.parse(req.query);
    const before = cursor ? decodeCursor(cursor, ["s", "s"]) : null;
    const rows = db
      .prepare(
        `SELECT * FROM workouts
         WHERE user_id = ? AND (? IS NULL OR (created_at, id) < (?, ?))
         ORDER BY created_at DESC, id DESC LIMIT ?`,
      )
      .all(
        uid(req),
        before ? 1 : null,
        before?.[0] ?? null,
        before?.[1] ?? null,
        limit + 1,
      ) as Row[];
    res.json(
      toPage(
        rows,
        limit,
        (r) => [String(r.created_at), String(r.id)],
        map.toWorkout,
      ),
    );
  });

  /** One saved workout, so a detail screen doesn't load the whole list. */
  router.get("/workouts/:id", auth, (req, res) => {
    const row = findOwn(String(req.params.id), uid(req));
    if (!row) {
      res.status(404).json({ error: "Workout not found." });
      return;
    }
    res.json(map.toWorkout(row));
  });

  router.post("/workouts", auth, (req, res) => {
    const w = v.workoutBody.parse(req.body);
    const id = randomUUID();
    const t = stamp();
    db.prepare(
      `INSERT INTO workouts (id, user_id, name, goal, place, minutes, exercises_json, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      uid(req),
      seal(w.name),
      w.goal,
      w.place,
      w.minutes,
      seal(JSON.stringify(w.exercises)),
      t,
      t,
    );
    res.status(201).json(map.toWorkout(findOwn(id, uid(req)) as Row));
  });

  router.put("/workouts/:id", auth, (req, res) => {
    const w = v.workoutBody.parse(req.body);
    const result = db
      .prepare(
        `UPDATE workouts SET name = ?, goal = ?, place = ?, minutes = ?, exercises_json = ?, updated_at = ?
         WHERE id = ? AND user_id = ?`,
      )
      .run(
        seal(w.name),
        w.goal,
        w.place,
        w.minutes,
        seal(JSON.stringify(w.exercises)),
        stamp(),
        String(req.params.id),
        uid(req),
      );
    if (!result.changes) {
      res.status(404).json({ error: "Workout not found." });
      return;
    }
    res.json(map.toWorkout(findOwn(String(req.params.id), uid(req)) as Row));
  });

  router.delete("/workouts/:id", auth, (req, res) => {
    const result = db
      .prepare("DELETE FROM workouts WHERE id = ? AND user_id = ?")
      .run(String(req.params.id), uid(req));
    res.status(result.changes ? 204 : 404).end();
  });

  return router;
}
