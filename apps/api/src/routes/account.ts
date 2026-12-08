import { Router } from "express";
import { uid, type AppContext } from "../context.ts";
import type { Row } from "../mappers.ts";
import { decodeCursor, pageQuery, toPage } from "../pagination.ts";
import type { Queries } from "../queries.ts";
import { deleteAllSessions, verifyPassword } from "../security/auth.ts";
import * as v from "../validation.ts";

/**
 * The signed-in person's own account: profile, delete, data export, who
 * opened their record, and which clinicians they share with.
 */
export function accountRoutes(ctx: AppContext, q: Queries) {
  const { db, cipher, seal, stamp, map, auth } = ctx;
  const router = Router();

  router.get("/me", auth, (req, res) => {
    res.json(map.toUser(ctx.findUser(uid(req)) as Row));
  });

  router.patch("/me", auth, (req, res) => {
    const body = v.profileBody.parse(req.body);
    db.prepare("UPDATE users SET name = ? WHERE id = ?").run(
      seal(body.name),
      uid(req),
    );
    res.json(map.toUser(ctx.findUser(uid(req)) as Row));
  });

  /** Deletes the account and every row that belongs to it. */
  router.delete("/me", auth, ctx.authLimiter, (req, res) => {
    const body = v.deleteAccountBody.parse(req.body);
    const row = ctx.findUser(uid(req)) as Row;
    if (!verifyPassword(body.password, String(row.password_hash))) {
      res.status(403).json({ error: "That password is not right." });
      return;
    }
    deleteAllSessions(db, uid(req));
    db.prepare("DELETE FROM users WHERE id = ?").run(uid(req));
    res.status(204).end();
  });

  /** Everything stored about this person, as one JSON file. */
  router.get("/me/export", auth, (req, res) => {
    const id = uid(req);
    const all = (sql: string) => db.prepare(sql).all(id) as Row[];
    res.attachment("360fitness-my-data.json");
    res.json({
      exportedAt: stamp(),
      account: map.toUser(ctx.findUser(id) as Row),
      goals: q.getGoals(id),
      health: q.getHealth(id),
      meals: all(
        "SELECT * FROM meals WHERE user_id = ? ORDER BY date, created_at",
      ).map(map.toMeal),
      workouts: all(
        "SELECT * FROM workouts WHERE user_id = ? ORDER BY created_at",
      ).map(map.toWorkout),
      workoutLogs: all(
        "SELECT * FROM workout_logs WHERE user_id = ? ORDER BY date, created_at",
      ).map(map.toLog),
      careTeam: q.careTeamOf(id),
    });
  });

  /** Who opened or changed this person's record, newest first, a page at a time. */
  router.get("/me/audit", auth, (req, res) => {
    const id = uid(req);
    const { limit, cursor } = pageQuery.parse(req.query);
    const [beforeId] = cursor ? decodeCursor(cursor, ["n"]) : [null];
    const rows = db
      .prepare(
        `SELECT a.id, a.at, a.action, a.target, a.status, a.actor_id, u.name AS actor_name
         FROM audit_log a LEFT JOIN users u ON u.id = a.actor_id
         WHERE (a.subject_id = ? OR a.actor_id = ?) AND (? IS NULL OR a.id < ?)
         ORDER BY a.id DESC LIMIT ?`,
      )
      .all(id, id, beforeId, beforeId, limit + 1) as Row[];
    res.json(
      toPage(
        rows,
        limit,
        (r) => [Number(r.id)],
        (r) => ({
          at: r.at,
          action: r.action,
          target: r.target ?? null,
          status: r.status,
          by:
            r.actor_id === id
              ? "you"
              : r.actor_name
                ? cipher.open(r.actor_name)
                : r.actor_id
                  ? "a deleted account"
                  : "not signed in",
        }),
      ),
    );
  });

  // ---- Care team: the clinicians a patient chose to share with -----------
  router.get("/me/care-team", auth, (req, res) => {
    res.json(q.careTeamOf(uid(req)));
  });

  router.post("/me/care-team", auth, (req, res) => {
    const body = v.careTeamBody.parse(req.body);
    const clinician = ctx.findUserByEmail(body.email);
    if (
      !clinician ||
      clinician.role !== "clinician" ||
      clinician.id === uid(req)
    ) {
      res.status(404).json({ error: "No clinician account uses that email." });
      return;
    }
    db.prepare(
      "INSERT OR IGNORE INTO care_team (patient_id, clinician_id, granted_at) VALUES (?, ?, ?)",
    ).run(uid(req), String(clinician.id), stamp());
    res.status(201).json(q.careTeamOf(uid(req)));
  });

  router.delete("/me/care-team/:id", auth, (req, res) => {
    const result = db
      .prepare(
        "DELETE FROM care_team WHERE patient_id = ? AND clinician_id = ?",
      )
      .run(uid(req), String(req.params.id));
    res.status(result.changes ? 204 : 404).end();
  });

  return router;
}
