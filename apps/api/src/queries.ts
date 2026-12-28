import type { AppContext } from "./context.ts";
import type { Row } from "./mappers.ts";

/** Monday-to-Sunday week containing the given YYYY-MM-DD day. */
export function weekOf(date: string) {
  const d = new Date(`${date}T00:00:00Z`);
  const offset = (d.getUTCDay() + 6) % 7;
  const days = Array.from({ length: 7 }, (_, i) =>
    new Date(d.getTime() + (i - offset) * 86_400_000)
      .toISOString()
      .slice(0, 10),
  );
  return { from: days[0], to: days[6], days };
}

export type HealthProfile = {
  conditions: string[];
  conditionOther: string | null;
  /** When the person first agreed to share these answers. */
  consentGivenAt: string;
  updatedAt: string;
};

/**
 * Reads that more than one group of routes needs (a patient's own screens
 * and a clinician's view of the same patient, or the data export).
 */
export function queries({ db, cipher, map }: AppContext) {
  const getGoals = (userId: string) =>
    map.toGoals(
      db.prepare("SELECT * FROM goals WHERE user_id = ?").get(userId) as
        Row | undefined,
    );

  /**
   * The health conditions a person shared, or null. Only the owner's own
   * routes and their data export call this; a clinician's view does not.
   */
  const getHealth = (userId: string): HealthProfile | null => {
    const row = db
      .prepare("SELECT * FROM health_profiles WHERE user_id = ?")
      .get(userId) as Row | undefined;
    if (!row) return null;
    const saved = JSON.parse(cipher.open(row.data)) as {
      conditions: string[];
      conditionOther: string | null;
    };
    return {
      conditions: saved.conditions,
      conditionOther: saved.conditionOther ?? null,
      consentGivenAt: String(row.consent_given_at),
      updatedAt: String(row.updated_at),
    };
  };

  const mealsOn = (userId: string, date: string) =>
    (
      db
        .prepare(
          "SELECT * FROM meals WHERE user_id = ? AND date = ? ORDER BY created_at",
        )
        .all(userId, date) as Row[]
    ).map(map.toMeal);

  /** The clinicians a patient chose to share with. */
  const careTeamOf = (patientId: string) =>
    (
      db
        .prepare(
          `SELECT u.id, u.name, u.email, c.granted_at FROM care_team c
           JOIN users u ON u.id = c.clinician_id
           WHERE c.patient_id = ? ORDER BY c.granted_at`,
        )
        .all(patientId) as Row[]
    ).map((r) => ({
      id: r.id,
      name: cipher.open(r.name),
      email: cipher.open(r.email),
      grantedAt: r.granted_at,
    }));

  /** One day's totals against the goals, plus that week at a glance. */
  function summaryFor(userId: string, date: string) {
    const week = weekOf(date);
    const goals = getGoals(userId);
    const totals = db
      .prepare(
        `SELECT COUNT(*) AS meals, COALESCE(SUM(kcal), 0) AS kcal, COALESCE(SUM(protein_g), 0) AS protein,
                COALESCE(SUM(carbs_g), 0) AS carbs, COALESCE(SUM(fat_g), 0) AS fat
         FROM meals WHERE user_id = ? AND date = ?`,
      )
      .get(userId, date) as Row;
    const kcalByDay = new Map(
      (
        db
          .prepare(
            "SELECT date, SUM(kcal) AS kcal FROM meals WHERE user_id = ? AND date BETWEEN ? AND ? GROUP BY date",
          )
          .all(userId, week.from, week.to) as Row[]
      ).map((r) => [String(r.date), Number(r.kcal)]),
    );
    const logs = db
      .prepare(
        "SELECT date, status FROM workout_logs WHERE user_id = ? AND date BETWEEN ? AND ?",
      )
      .all(userId, week.from, week.to) as Row[];
    const doneOn = (d: string) =>
      logs.filter((l) => l.date === d && l.status === "done").length;
    const round = (n: unknown) => Math.round(Number(n) * 10) / 10;
    return {
      date,
      goals,
      eaten: {
        kcal: Number(totals.kcal),
        proteinG: round(totals.protein),
        carbsG: round(totals.carbs),
        fatG: round(totals.fat),
      },
      mealsCount: Number(totals.meals),
      workoutsDone: doneOn(date),
      week: {
        from: week.from,
        to: week.to,
        workoutsDone: logs.filter((l) => l.status === "done").length,
        workoutsPlanned: logs.filter((l) => l.status === "planned").length,
        target: goals.workoutsPerWeek,
        days: week.days.map((d) => ({
          date: d,
          kcal: kcalByDay.get(d) ?? 0,
          workoutsDone: doneOn(d),
        })),
      },
    };
  }

  return { getGoals, getHealth, mealsOn, careTeamOf, summaryFor };
}

export type Queries = ReturnType<typeof queries>;
