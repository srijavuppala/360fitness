import { Router } from "express";
import type { AppContext } from "../context.ts";
import type { Row } from "../mappers.ts";
import { decodeCursor, pageQuery, toPage } from "../pagination.ts";
import * as v from "../validation.ts";

/** Admins: the audit log, newest first, a page at a time, with no health data. */
export function adminRoutes(ctx: AppContext) {
  const { db, adminOnly } = ctx;
  const router = Router();

  router.get("/admin/audit", adminOnly, (req, res) => {
    const { userId } = v.auditQuery.parse(req.query);
    const { limit, cursor } = pageQuery.parse(req.query);
    const [beforeId] = cursor ? decodeCursor(cursor, ["n"]) : [null];
    const rows = db
      .prepare(
        `SELECT * FROM audit_log
         WHERE (? IS NULL OR subject_id = ? OR actor_id = ?) AND (? IS NULL OR id < ?)
         ORDER BY id DESC LIMIT ?`,
      )
      .all(
        userId ?? null,
        userId ?? null,
        userId ?? null,
        beforeId,
        beforeId,
        limit + 1,
      ) as Row[];
    res.json(
      toPage(
        rows,
        limit,
        (r) => [Number(r.id)],
        (r) => ({
          id: r.id,
          at: r.at,
          actorId: r.actor_id ?? null,
          subjectId: r.subject_id ?? null,
          action: r.action,
          target: r.target ?? null,
          status: r.status,
          ip: r.ip ?? null,
        }),
      ),
    );
  });

  return router;
}
