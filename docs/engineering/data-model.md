# Data model

SQLite, created and upgraded by `apps/api/src/db.ts` when the API starts.
Every table that holds a person's data has a `user_id` and is deleted with
the account (`ON DELETE CASCADE`). "Sealed" means AES-256-GCM encrypted
before it is stored; numbers the server adds up stay readable.

| Table | Holds | Sealed fields |
| --- | --- | --- |
| `users` | id, email, name, password hash (scrypt), role (patient, clinician, admin), failed sign-ins, lock time | email (found by a keyed hash, `email_hash`), name |
| `auth_tokens` | a hash of each sign-in token, when it started, last used and ends | none (only hashes) |
| `goals` | daily kcal, protein, carbs, fat, workouts a week, note, and the plan behind a worked-out goal (`plan_json`) | note, plan |
| `health_profiles` | the person's health condition answers and when they agreed to share them | all of it, as one value |
| `meals` | date, meal type, name, kcal, grams of protein, carbs and fat, common food id, portions | name |
| `workouts` | saved workouts: name, goal, place, minutes, exercises | name, exercises |
| `workout_logs` | planned or done sessions: date, title, minutes, source, done time | title |
| `care_team` | which clinician a patient shares with, and since when | none |
| `audit_log` | who did what to whose record, when, the result and IP; ids only | none (holds no health data); append-only by trigger, kept after an account is deleted |
| `meta` | the check value that proves the server has the right key | none |

Indexes: `meals(user_id, date)`, `workout_logs(user_id, date)`,
`workouts(user_id)`, `care_team(clinician_id)`, and the audit log by subject
and by actor.

## How goals and calorie targets are worked out

The planner lives in `apps/mobile/src/features/nutrition/logic/targets.ts`
and the server checks the same ranges (`goalPlan` in `validation.ts`).

1. **Maintenance:** the 2023 Dietary Reference Intakes adult EER equation for
   the person's sex and activity, from age, height and weight.
2. **Change:** about 7,700 kcal per kg. The chosen pace (0.25, 0.5 or 0.75 kg
   a week) sets a daily deficit or surplus, capped at 15% of maintenance.
3. **Macros:** 18% protein, 30% fat, 52% carbohydrate; fibre 14 g per
   1,000 kcal.
4. **Limits:** adults 19 and up only; no weight-loss plan below a BMI of
   18.5; the goal stays between 800 and 6,000 kcal.
5. **Health conditions** add flags, never numbers: rules combine by taking
   the stricter one. A goal typed from a doctor's numbers is never changed.
6. **When answers change**, a worked-out goal is worked out again; Today
   shows "kcal left" as goal minus what's logged, and each meal slot gets a
   share of the day (breakfast 25%, lunch 35%, dinner 30%, snack 10%).

Goals don't adjust themselves from logged history yet. A reasonable next
step: compare the last 14 days' average intake and weigh-ins with the plan,
and suggest (never apply) a new pace.
