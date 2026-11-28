# Workouts: planning, logging and verification

Implemented November 28, 2026 in `apps/mobile`, including its Expo browser preview. The independent `apps/web` companion website is not connected to these workout records.

## What people can do

Open **My Plan → My workouts**, or **Today → My workouts**. Create a reusable routine or edit a home, gym, cardio or mobility example. Add strength exercises with sets, reps and optional kg/lb loads; add timed exercises with seconds. Duplicate the previous set, change rest time, move exercises and remove unwanted sets. Choosing pounds converts existing loads and remembers the preference for new routines.

**My week** schedules routines on real calendar dates. Move, skip, undo a skip or remove a planned workout. A schedule is not a completed workout. Start today's scheduled workout, or start directly from Routines. Use the existing active session before starting a second one.

**During a workout**, edit actual reps, load or time, then check each completed set. Each completed set starts the exercise's visual rest countdown. Pause freezes workout/rest time; Save & leave pauses and persists the session. Today and the planner offer Resume. Inputs save when leaving their fields; set actions save immediately. Finish validates any open numeric field before showing a review. Actual duration and date are editable at confirmation; only checked sets contribute to summaries.

**History** shows the completed session's own exercise/set snapshot, actual duration, checked reps, timed activity and recorded load volume. Unchecked sets remain labelled incomplete. Reviewing or repeating a workout does not change the previous log. Repeat starts a fresh session with reset checkmarks without making another routine. A mistaken completed log can be deleted with confirmation; weekly totals update accordingly.

## How it is built

| Part | Responsibility |
| --- | --- |
| `src/domain/workouts.ts` | Types, validation, immutable transitions, dates, units, timestamp-based timers and summaries |
| `src/domain/workout-library.ts` | Small editable example routines; no catalog/API dependency |
| `src/domain/local-records.ts` | Shared date/ID helpers; prevents a workout/meal import cycle |
| `src/domain/meals.ts` | Adds optional versioned workout data to AppState and validates it on restore |
| `src/components/workouts` | Routine and exercise editors, input commit registry, shared controls and save/error handling |
| `src/app/workouts.tsx` | Weekly plan, reusable routines and history |
| `src/app/workout-session.tsx` | Active logging, pause/rest/resume, finish review and discard |

Workout data lives in the existing local SQLite state record on phones, or localStorage in the browser preview. Legacy saves without workouts still open. All mutations use the existing serialized save queue; committed app state updates only after persistence succeeds. Failed numeric writes keep visible input for retry. An exercise name clears only after a successful add. Stable completion IDs and stable calendar operation IDs prevent repeated confirmations from duplicating records.

No new runtime dependencies or AI requests. Timer ticks do not write to disk. Only the session screen updates each second; the planner's date check runs every 30 seconds and on app activation. Completed history initially renders ten entries, with Show more. Routine edits never rewrite existing sessions; changing units converts editable loads while past logs retain their recorded units. Workout totals do not alter food targets.

## Verification

- Full mobile suite: **112/112 passing**, independently run with `TZ=America/Chicago` and `TZ=UTC`; **17 workout tests** cover legacy restore, data validation, snapshots, duplicate completion/calendar retries, units, date boundaries, schedule actions, pause/rest/resume, repeat and summaries.
- TypeScript and ESLint: passing. No dependency/lockfile changes.
- Companion website regression: all eight tests, lint, TypeScript and production build pass after extending the shared meal-domain module. Its existing large Firebase chunk warning remains.
- Web, iOS and Android bundle exports: passed. These establish bundling, not a signed install or physical-device acceptance.
- Browser checks with a fictional local profile: create routine → edit 8 reps/20 kg → save → schedule today → start → change to 9 reps and check set → pause/reload → add a 120-second timed exercise → save/leave/reload → resume → review 25 minutes → complete → history. One log, two checked sets, nine strength reps, 180 kg of recorded load volume, 120 timed seconds and 25 actual minutes appeared correctly.
- Invalid negative reps prevented finishing, retained the typed value and showed a correction. A failed add caused by those invalid inputs retained the exercise name; correction allowed adding it.
- Editing the routine to pounds left the completed log at 20 kg and the saved routine at its original eight-rep target. A new routine used the remembered unit; an incomplete draft could switch units before naming exercises.
- Phone-width inspection at 390 × 844 and 320 × 740: no horizontal clipping in inspected views, readable wrapping, fixed session actions and independently scrolling content.
- Fresh code review found and rechecked fixes for failed-add text retention, calendar retry duplication and remembered units; no remaining material finding reported.

Evidence: `apps/mobile/qa/workouts/weekly-plan-390.png`, `completed-log-390.png` and `completed-log-320.png` (fictional QA records). Existing meal-prep code still emits its pre-existing import-cycle warning in development; workouts do not introduce a new cycle. Build output can include existing toolchain color/environment warnings.

One pre-existing target-date test used a UTC-midnight string for a local-date calculation and failed in Chicago. Its fixture now constructs local noon; the production target calculation is unchanged.

## Remaining checks and useful next improvements

1. Test on actual iPhone/Android builds: native keyboards, VoiceOver/TalkBack, SQLite disk failures, background/foreground, force-close/resume and enlarged text. Browser reload/persistence does not prove native SQLite behavior. The visual timer has no background notification, vibration or audio.
2. Add a last-performance hint and optional “use last set” after observing real logging sessions. The current Add set already copies the previous set's values; Repeat carries the previous session's values with unchecked sets.
3. If users log long routines, show one exercise at a time or collapse completed exercises. Measure taps per set and time to begin before changing the flow.
4. For larger histories, move workout events to indexed SQLite rows instead of extending the app's single JSON record. There are bounded limits (100 routines, 40 exercises per routine, 50 sets per exercise, 3,000 scheduled items, 5,000 sessions); reaching a bound returns an error rather than silently dropping history.
5. Add explicit export/backup and account-isolated storage before cross-device sync. This module inherits the existing per-installation data workspace; sign-out does not clear or separate local workout records. No cloud workout sync or website/mobile synchronization is claimed.

No Firebase deployment, app-store release or production rollout is part of this implementation.
