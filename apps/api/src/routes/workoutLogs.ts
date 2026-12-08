import { randomUUID } from "node:crypto";
import { Router } from "express";
import { uid, type AppContext } from "../context.ts";
import type { Row } from "../mappers.ts";
import { decodeCursor, pageQuery, toPage } from "../pagination.ts";
import * as v from "../validation.ts";

/** The workout log: sessions planned for a day or done, and their history. */
export function workoutLogRoutes(ctx: AppContext) {
  const { db, seal, stamp, map, auth } = ctx;
  const router = Router();

  const byId = (id: string) =>
    db.prepare("SELECT * FROM workout_logs WHERE id = ?").get(id) as Row;

  /** Sessions between two days (at most MAX_RANGE_DAYS), oldest first. */
  router.get("/workout-logs", auth, (req, res) => {
    const { from, to } = v.rangeQuery.parse(req.query);
    const rows = db
      .prepare(
        "SELECT * FROM workout_logs WHERE user_id = ? AND date BETWEEN ? AND ? ORDER BY date, created_at",
      )
      .all(uid(req), from, to) as Row[];
    res.json(rows.map(map.toLog));
  });

  /** Every session, newest day first, a page at a time; ?status=done for finished ones. */
  router.get("/workout-logs/history", auth, (req, res) => {
    const { limit, cursor } = pageQuery.parse(req.query);
    const { status } = v.logStatusQuery.parse(req.query);
    const before = cursor ? decodeCursor(cursor, ["s", "s", "s"]) : null;
    const rows = db
      .prepare(
        `SELECT * FROM workout_logs
         WHERE user_id = ? AND (? IS NULL OR status = ?)
           AND (? IS NULL OR (date, created_at, id) < (?, ?, ?))
         ORDER BY date DESC, created_at DESC, id DESC LIMIT ?`,
      )
      .all(
        uid(req),
        status ?? null,
        status ?? null,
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
        map.toLog,
      ),
    );
  });

  router.post("/workout-logs", auth, (req, res) => {
    const l = v.workoutLogBody.parse(req.body);
    const id = randomUUID();
    const t = stamp();
    db.prepare(
      `INSERT INTO workout_logs (id, user_id, date, title, minutes, source, ref_id, status, done_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      uid(req),
      l.date,
      seal(l.title),
      l.minutes,
      l.source,
      l.refId ?? null,
      l.status,
      l.status === "done" ? t : null,
      t,
    );
    res.status(201).json(map.toLog(byId(id)));
  });

  router.patch("/workout-logs/:id", auth, (req, res) => {
    const current = db
      .prepare("SELECT * FROM workout_logs WHERE id = ? AND user_id = ?")
      .get(String(req.params.id), uid(req)) as Row | undefined;
    if (!current) {
      res.status(404).json({ error: "Workout not found." });
      return;
    }
    const patch = v.workoutLogPatch.parse(req.body);
    const next = { ...map.toLog(current), ...patch };
    const doneAt = next.status === "done" ? (current.done_at ?? stamp()) : null;
    db.prepare(
      "UPDATE workout_logs SET date = ?, title = ?, minutes = ?, status = ?, done_at = ? WHERE id = ? AND user_id = ?",
    ).run(
      String(next.date),
      seal(String(next.title)),
      Number(next.minutes),
      String(next.status),
      doneAt as string | null,
      String(current.id),
      uid(req),
    );
    res.json(map.toLog(byId(String(current.id))));
  });

  router.delete("/workout-logs/:id", auth, (req, res) => {
    const result = db
      .prepare("DELETE FROM workout_logs WHERE id = ? AND user_id = ?")
      .run(String(req.params.id), uid(req));
    res.status(result.changes ? 204 : 404).end();
  });

  return router;
}
