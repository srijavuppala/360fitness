# Requirements

## Primary user story

As someone working toward a weight or fitness goal, possibly with a health
condition my care team follows, I want to set a goal, log meals and workouts
in a few taps, and see what's left for today and this week, so that I stay
on track without counting by hand.

## Acceptance criteria

1. **Account.** I can sign up and sign in with email and password, and only
   I can see or change my data.
2. **Goal.** From my age, sex, height, weight, activity and pace, the app
   works out a daily calorie and macro goal between 800 and 6,000 kcal. It
   works out goals for adults (19 and up) only, and won't plan weight loss
   below a BMI of 18.5. A goal I type
   from my doctor's numbers is kept exactly as typed.
3. **Log a meal.** I can pick a common food and a portion (½ to 2), or type
   my own, and Today's "kcal left" changes straight away.
4. **Workouts.** I can plan a workout and tick it done in one tap; Today
   shows workouts done this week against my goal.
5. **History.** Diary and History show past meals and workouts 20 at a time,
   with nothing repeated or skipped when I add something while scrolling.
6. **Health conditions.** Sharing conditions is optional, private to me, and
   adds the right notices to my goal (for example, kidney: protein marked
   for my care team).
7. **Everywhere.** It works on iPhone, Android and the web, and the public
   demo works with sample data and no sign-up.
8. **My data.** I can export everything stored about me and delete my
   account and all of its data.

## Functional requirements

- Accounts: register, sign in, sign out, rename, delete with password.
- Goals: worked out from a plan (2023 DRI EER equations) or typed in;
  workouts per week.
- Meals: log, edit, delete per day; common foods with portions; recent
  foods; paged history.
- Workouts: saved workouts with exercises; planned and done sessions; paged
  history; guided session.
- Summary: a day's totals and the week's workout progress.
- Health conditions: optional answers, owner-only, combined by the stricter
  rule, never by averaging.
- Care team: share read-only access with a clinician and take it back.
- Audit and data rights: who opened or changed my record; export; delete.

## Non-functional requirements

| Area | Requirement | How it's checked |
| --- | --- | --- |
| Privacy | Names, emails, foods, notes, plans and workouts encrypted at rest (AES-256-GCM) | `test/integration/safeguards.test.ts` |
| Access | Every query scoped to the signed-in account; clinicians read-only and only with consent | integration tests |
| Sessions | Auto sign-out after 15 quiet minutes, 12 hours at most; 5 wrong passwords lock for 15 minutes | integration tests |
| Logging | No health data in logs, audit entries or error messages | tests on errors and audit rows |
| Performance (target) | A day's meals or the summary answer in under 200 ms on one small server | not measured yet |
| Scale (target) | 100 people using it at once on one instance (SQLite in WAL mode) | not load-tested yet |
| Availability (target) | 99% once hosted; `/health` answers 503 when the database can't be read so the host restarts it | Docker health check in CI |
| Platforms | iPhone, Android, web from one codebase | `expo export --platform all` in CI |
| Quality | Coverage gates: API 95% lines, 85% branches, 90% functions; app logic 90% / 85% / 80% | `npm run check` in CI |

HIPAA: these are safeguards only. Before real patients the app also needs
signed business associate agreements with the host and vendors, a written
risk analysis and policies, a breach plan, and a privacy review.

## Definition of done

A change is done when:

- [ ] It meets its acceptance criteria in the app against the real API and
      in demo mode.
- [ ] New logic has unit tests and new routes have integration tests.
- [ ] `npm run check` passes in `apps/api` and `apps/mobile`, and the
      Docker job in CI passes.
- [ ] No health data is added to logs, errors or the audit log.
- [ ] ARCHITECTURE.md, the API README or these pages are updated if the
      change alters them.
- [ ] It is reviewed and merged only with the owner's yes.
