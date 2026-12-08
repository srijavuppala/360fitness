import { Router, type Request, type Response } from "express";
import { uid, type AppContext } from "../context.ts";
import type { Row } from "../mappers.ts";
import { decodeCursor, pageQuery, toPage } from "../pagination.ts";
import type { Queries } from "../queries.ts";
import * as v from "../validation.ts";

/** Clinicians: a read-only view of the patients who shared with them. */
export function clinicianRoutes(ctx: AppContext, q: Queries) {
  const { db, cipher, clinicianOnly } = ctx;
  const router = Router();

  /** The patient's id if they shared with this clinician; else answers 404. */
  const sharedPatient = (req: Request, res: Response) => {
    const patientId = String(req.params.id);
    res.locals.auditSubject = patientId;
    const ok = db
      .prepare(
        "SELECT 1 FROM care_team WHERE patient_id = ? AND clinician_id = ?",
      )
      .get(patientId, uid(req));
    if (!ok) {
      res.status(404).json({ error: "Patient not found." });
      return null;
    }
    return patientId;
  };

  /** Patients in the order they shared, a page at a time. */
  router.get("/patients", clinicianOnly, (req, res) => {
    const { limit, cursor } = pageQuery.parse(req.query);
    const after = cursor ? decodeCursor(cursor, ["s", "s"]) : null;
    const rows = db
      .prepare(
        `SELECT u.id, u.name, c.granted_at FROM care_team c
         JOIN users u ON u.id = c.patient_id
         WHERE c.clinician_id = ? AND (? IS NULL OR (c.granted_at, c.patient_id) > (?, ?))
         ORDER BY c.granted_at, c.patient_id LIMIT ?`,
      )
      .all(
        uid(req),
        after ? 1 : null,
        after?.[0] ?? null,
        after?.[1] ?? null,
        limit + 1,
      ) as Row[];
    res.json(
      toPage(
        rows,
        limit,
        (r) => [String(r.granted_at), String(r.id)],
        (r) => ({
          id: r.id,
          name: cipher.open(r.name),
          sharedAt: r.granted_at,
        }),
      ),
    );
  });

  router.get("/patients/:id/summary", clinicianOnly, (req, res) => {
    const patientId = sharedPatient(req, res);
    if (!patientId) return;
    const { date } = v.dateQuery.parse(req.query);
    res.json(q.summaryFor(patientId, date));
  });

  router.get("/patients/:id/meals", clinicianOnly, (req, res) => {
    const patientId = sharedPatient(req, res);
    if (!patientId) return;
    const { date } = v.dateQuery.parse(req.query);
    res.json(q.mealsOn(patientId, date));
  });

  return router;
}
