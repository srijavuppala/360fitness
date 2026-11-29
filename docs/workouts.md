# Workouts: planning, logging and verification

Implemented November 28, 2026 in the original `apps/web` interface and `apps/mobile`. Both use the same pure workout domain. The web account workspace and native per-installation workspace remain separate; their records do not automatically synchronize with each other.

## What people can do

On mobile, open the **Workouts** bottom tab, **My Plan → My workouts**, or **Today → My workouts**. On the website, open **Workouts** in the existing sidebar or phone navigation. Overview and Meal Plan link into training; Progress shows completed workouts, minutes and sets for its selected period. Create a reusable routine or edit a home, gym, cardio or mobility example. Add strength exercises with sets, reps and optional kg/lb loads; add timed exercises with seconds. Duplicate the previous set, change rest time, move exercises and remove unwanted sets. Choosing pounds converts existing loads and remembers the preference for new routines.

**My week** schedules routines on real calendar dates. Move, skip, undo a skip or remove a planned workout. A schedule is not a completed workout. Start today's scheduled workout, or start directly from Routines. Use the existing active session before starting a second one.

**During a workout**, edit actual reps, load or time, then check each completed set. Each completed set starts the exercise's visual rest countdown. Pause freezes workout/rest time; Save & leave pauses and persists the session. Today and the planner offer Resume. Inputs save when leaving their fields; set actions save immediately. Finish validates any open numeric field before showing a review. Actual duration and date are editable at confirmation; only checked sets contribute to summaries.

**History** shows the completed session's own exercise/set snapshot, actual duration, checked reps, timed activity and recorded load volume. Unchecked sets remain labelled incomplete. Reviewing or repeating a workout does not change the previous log. Repeat starts a fresh session with reset checkmarks without making another routine. A mistaken completed log can be deleted with confirmation; weekly totals update accordingly.

## How it is built

| Part                                                                        | Responsibility                                                                               |
| --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `src/domain/workouts.ts`                                                    | Types, validation, immutable transitions, dates, units, timestamp-based timers and summaries |
| `src/domain/workout-library.ts`                                             | Small editable example routines; no catalog/API dependency                                   |
| `src/domain/local-records.ts`                                               | Shared date/ID helpers; prevents a workout/meal import cycle                                 |
| `src/domain/meals.ts`                                                       | Adds optional versioned workout data to AppState and validates it on restore                 |
| `src/components/workouts`                                                   | Routine and exercise editors, input commit registry, shared controls and save/error handling |
| `src/app/(tabs)/training.tsx`, `src/components/workouts/WorkoutPlanner.tsx` | Visible native Workouts tab; `/workouts` redirects here for existing links                   |
| `src/app/workout-session.tsx`                                               | Active logging, pause/rest/resume, finish review and discard                                 |

Workout data lives in the existing local SQLite state record on phones, or localStorage in the browser preview. Legacy saves without workouts still open. All mutations use the existing serialized save queue; committed app state updates only after persistence succeeds. Failed numeric writes keep visible input for retry. An exercise name clears only after a successful add. Stable completion IDs and stable calendar operation IDs prevent repeated confirmations from duplicating records.

No new runtime dependencies or AI requests. Timer ticks do not write to disk. Only the session screen updates each second; the planner's date check runs every 30 seconds and on app activation. Completed history initially renders ten entries, with Show more. Routine edits never rewrite existing sessions; changing units converts editable loads while past logs retain their recorded units. Workout totals do not alter food targets.

## Original website integration

The website retains its existing green/lime design, dialogs, sidebar and responsive menu. Its weekly calendar, routine editor, session logger and history use the shared workout transitions. Completed logs support corrections to actual sets, minutes and date. Last-performance hints show a previous completed set; Add set copies the prior set's values. Workout routes load lazily, and no new runtime dependency was added.

Guest workout records are part of the existing versioned localStorage workspace. Session field drafts use per-tab, per-owner sessionStorage, preserving invalid numeric text across reload without overwriting another tab's draft. Closing a tab can clear unsaved field edits; use Save progress to persist them. Checking a set, pausing or finishing first validates and saves current inputs. Failed validation or writes retain the visible draft. A draft-specific session URL can recover the cached original session after reload, including when another tab finished or replaced it. Remote session changes keep the current editor open with a conflict message; stale edits and stale discard actions cannot replace newer saved progress. Guest saves use the browser Web Locks API plus a fresh-storage comparison; older browsers without Web Locks have comparison protection but cannot guarantee serialization between simultaneous processes.

When existing Firebase configuration is enabled, workouts use owner-only `users/{uid}/webRecords` documents for metadata, each routine, calendar item, completed session and the active session. Every workout transaction compares the expected changed records and a shared metadata revision, then atomically writes the records and advances the revision. This prevents cross-record races such as scheduling a concurrently deleted routine. Completing a workout deletes active and adds history in the same transaction. Existing owner-only rules require no deployment change. Guest/account transitions remount the editor for that owner. Cloud configuration and live Google/App Check acceptance are still deployment checks.

Existing Settings JSON export/restore includes workouts and accepts older meal-only backups. Web backups are not interchangeable with native app-state backups. Large cloud restores retain the existing 450-record operation limit; no history is silently truncated. The browser download event could not be captured in the automated session, so OS download/file-picker acceptance remains manual; JSON export/restore and cloud record round trips are covered by tests.

## Visual guidance update

The opening workout view now shows saved workouts and illustrated examples, with My week and History available as explicit tabs. A three-step Choose → Log sets → Finish guide explains the workflow. Four locally bundled 640 px JPEG illustrations (about 284 KiB total, shared between both apps) make home, gym, walking and mobility examples recognizable. Prompt provenance is in `apps/mobile/assets/workouts/README.md`.

Selecting an example opens a short exercise preview. Save & start saves the reusable routine and starts its independent session in one existing serialized/transactional update; Customize first opens the full editor; Save for later keeps the routine without starting a timer. Existing in-progress workouts prevent a second start and display the reason. No records or schema were migrated.

Logging uses the word Weight, visible Done controls and optional inline help with a labelled example. Timed-only workouts explain seconds with a 60-second example. Done indicates completion; it does not claim an unsaved correction is persisted. The finish button becomes available after a set is completed, with an instruction explaining this state. Native 320 px fields were tightened to leave more room for values.

Acceptance: native image cards, preview, active-workout guard and expanded logging help were inspected at 390/320 px; the current native session was left unchanged. In the web guest test workspace, Mobility break preview → Save & start → two timed sets Done → Finish (two actual minutes) produced one additional completed session and one reusable routine. Existing week/history navigation remains available. Screenshots include `illustrated-choices-390.png`, `illustrated-preview-390.png`, `logging-help-390.png` and `set-controls-320.png` under mobile QA, plus the web illustrated choices.

## Body focus guidance

Workout choices and saved routines now show a Focus summary. Starter previews include a shared front/back body-area map, named target chips and a Targets label for each exercise. The active session and exercise editors retain compact text labels so the set inputs remain easy to reach. Both interfaces use the same exact-name lookup and schematic geometry; this adds no dependency, remote request or persisted metadata.

New gym examples say “Dumbbell chest press”; mobility examples say “Shoulder circles” and “Standing calf stretch”. Existing saved routines and sessions retain their names. Custom or ambiguous names (including “Dumbbell press”, “Gentle mobility” and “Stretch”) show “Target not specified”; mixed routines explicitly disclose missing targets. The map shows general focus areas, not muscle activation intensity or a form demonstration. Endurance and mobility are labelled separately from strength.

Target references include the ACE exercise library entries for [goblet squat](https://www.acefitness.org/resources/everyone/exercise-library/362/goblet-squat/), [push-up](https://www.acefitness.org/resources/everyone/exercise-library/41/push-up/), [glute bridge](https://www.acefitness.org/resources/everyone/exercise-library/49/glute-bridge/), [dumbbell chest press](https://www.acefitness.org/resources/everyone/exercise-library/equipment/dumbbells/) and [calf stretches](https://www.acefitness.org/resources/everyone/exercise-library/equipment/no-equipment/?page=7). Labels and silhouette regions are simplified product guidance rather than an exhaustive muscle inventory.

Body-focus acceptance: native 390 px preview and existing active-session labels inspected; its zero checked sets and entered 8 reps/44.09 lb remained intact. Website 320 px mobility preview displays only shoulders/calves highlighted, with no document overflow (320 px viewport and document width). Existing vague mobility exercises still show the unspecified fallback. Fresh code review found no material issues. Native VoiceOver/TalkBack and physical-device rendering remain manual release checks.

## Health merge and goals

Integrated Sakshi Sharma's `feature/re-analysize-nutrient-goal` with the workout feature and current main (including food search). Conflicts in Today, History, saved-state parsing and nutrition tests keep the evaluated nutrition targets, food search, workout navigation and both validators. Sakshi's commits remain in history. The unrelated glucose/MCP/cleanup work in PR #4 is not included.

Native **Workouts / History → Goals & progress** and website **Progress** now support three optional, user-chosen goals: completed workouts per Monday–Sunday week, one strength movement's reps/load in the same completed set, and body-weight progress from a chosen baseline. Strength cards show first/latest logged sets. Dated weigh-ins support correction (one measurement per date), kg/lb conversion, recent history and logging without a target. No weight, pace or deadline is prescribed; changing these tracking goals does not alter the nutrition profile.

Optional `WorkoutData.tracking` stores the goals and weigh-ins. Older saves work without it. Website backups and `workout-meta` records retain it; existing revision-guarded Firestore transactions protect these writes. Native uses its existing per-installation local storage. Native and website data remain separate.

Merge review fixes: unreadable health sections are quarantined until explicitly replaced/removed; cloud health restoration now previews the backup, re-reads the server and rejects account/local/remote changes before confirmation; older v2 cloud profiles missing exact age can be read, replaced or deleted and restore as editable answers without guessing an age. A clinician value for one nutrient does not clear the review flag for another flagged nutrient. The health integration fixture now supplies the clinician source required by Sakshi's current schema.

Fresh acceptance: native goal setup → invalid weigh-in retained → 175 lb logged → corrected to 174 lb → reload retains one measurement and 60% progress. Existing active workout remains at zero checked sets with its 8 reps/44.09 lb entry. Today retains one food-search action, health access and Resume workout; the optional health screen was inspected without recording a condition. Website weight logging without a goal → goal setup (invalid weekly count retained) → all three targets saved → 77.5 kg correction → reload retains 3/4 weekly workouts, achieved strength target and 50% weight progress. Native 390 px, website desktop 1280 px and 320 px goal editor inspected without document overflow. Evidence: `fitness-goals-390.png`, `merged-health-390.png` under mobile QA; `fitness-goals-desktop.png`, `fitness-goal-editor-320.png` under web QA. Values are fictional QA examples.

Final validation: **184 mobile unit tests**, **20 website tests**, **95 backend tests**, **90 Firestore rule tests**, **6 mobile cloud tests** and **1 website cloud test** pass. Typechecks, lint, profile-rules drift check, website production build and web/iOS/Android exports pass. Cloud tests include an administratively seeded legacy v2 profile's replacement/deletion, owner/outsider/unverified health access, actual fitness-goal/measurement round trips and workout transaction races. Code review findings were reproduced by failing tests and fixed; no re-review was substituted for verification.

Release requirements: deploy the updated Firestore rules before using native health backup; Firebase deployment is separate from merging code. Native physical-device, VoiceOver/TalkBack, live sign-in/App Check and clinical validation remain release checks. The engineering controls do not establish HIPAA compliance; see [HHS health-app developer resources](https://www.hhs.gov/hipaa/for-professionals/special-topics/health-apps/index.html).

## Verification

- Full mobile suite: **184/184 passing** after health/goals integration (previous 112 also independently run with `TZ=America/Chicago` and `TZ=UTC`); **28 workout/focus/goals tests** cover classification, legacy restore, goal progress, data validation, snapshots, duplicate completion/calendar retries, units, date boundaries, schedule actions, pause/rest/resume, repeat and summaries.
- TypeScript and ESLint: passing. No dependency/lockfile changes.
- Website: **20/20 tests**, ESLint, TypeScript and production build pass. Coverage includes old workspaces, fitness goals, JSON backup/cloud round trips, record boundaries, invalid draft retention, atomic completion transitions, log corrections and stale session guards. Its existing large Firebase chunk warning remains.
- Actual web cloud adapter tested with local Firestore/Auth emulators on Java 21: atomic set/completion saves, stale session rejection, concurrent routine deletion/scheduling (exactly one commits), valid resulting account state and denied unauthenticated access. This test is included in GitHub Actions.
- Original website browser acceptance: sidebar → starter customization → kg load and timed exercise → schedule today → start → invalid reps/reload/save rejection → correct 9 reps at 20 kg and 120 seconds → check two sets → pause/reload → review 25 actual minutes → finish/history. Correction to 10 reps and 26 minutes updated history and original Progress to one workout, 26 minutes and two checked sets. Inspected at desktop, 390 px and 320 px; narrow dialog document width was 320 px without horizontal overflow.
- Visible native Workouts tab opens the extracted planner, retaining existing local routines and history. Web, iOS and Android exports pass with the new tab.
- Web, iOS and Android bundle exports: passed. These establish bundling, not a signed install or physical-device acceptance.
- Browser checks with a fictional local profile: create routine → edit 8 reps/20 kg → save → schedule today → start → change to 9 reps and check set → pause/reload → add a 120-second timed exercise → save/leave/reload → resume → review 25 minutes → complete → history. One log, two checked sets, nine strength reps, 180 kg of recorded load volume, 120 timed seconds and 25 actual minutes appeared correctly.
- Invalid negative reps prevented finishing, retained the typed value and showed a correction. A failed add caused by those invalid inputs retained the exercise name; correction allowed adding it.
- Editing the routine to pounds left the completed log at 20 kg and the saved routine at its original eight-rep target. A new routine used the remembered unit; an incomplete draft could switch units before naming exercises.
- Phone-width inspection at 390 × 844 and 320 × 740: no horizontal clipping in inspected views, readable wrapping, fixed session actions and independently scrolling content.
- Fresh code review found and rechecked fixes for failed-add text retention, calendar retry duplication and remembered units; no remaining material finding reported.

Evidence: `apps/mobile/qa/workouts/` (including `workouts-tab-390.png`) and `apps/web/qa/workouts/` (desktop week and 390/320 px completed logs), all fictional QA records. Existing meal-prep code still emits its pre-existing import-cycle warning in development; workouts do not introduce a new cycle. Build output can include existing toolchain color/environment warnings.

One pre-existing target-date test used a UTC-midnight string for a local-date calculation and failed in Chicago. Its fixture now constructs local noon; the production target calculation is unchanged.

## Workout coach (Today · Body · Targets · Log)

Added November 29, 2026 on native/Expo web. The Workouts tab now opens on **Today**, with icon tabs for Today, Body, Targets, Log, Routines and My week. Legacy `?view=history` links open Log.

- **Today** generates a workout from a 46-exercise catalog (`src/domain/exercise-catalog.ts`: primary/assisting muscles, equipment level, load step, form cue, icon). The focus (push, pull, legs, upper, lower, full body) is ranked by muscle recovery and remaining weekly sets. New users start with full body. Length (20–75 min → 3–8 exercises), equipment (bodyweight ⊂ dumbbells ⊂ full gym), goal and experience live in optional `WorkoutData.coach`. Switch, shuffle, swap (same main muscle and equipment), remove, “don’t recommend again” and Save as routine are supported. The plan is stored once per day and locked once started. Starting it creates a normal active session without creating a routine.
- **Weights** use double progression: reaching the top of the rep range on every set at the top load adds the smallest step (2.5 kg / 5 lb barbell, 2 kg / 2.5 lb dumbbell) and drops to the bottom of the range; otherwise aim for one more rep. Without history, a starting estimate is derived from profile body weight and marked as calibrating. Bodyweight moves progress reps; holds progress by 5 s (max 300 s).
- **Body** estimates per-muscle recovery: each completed set adds fatigue (main muscle 1, assisting 0.5) that wears off over 72 h (chest, back, quads, hamstrings, glutes) or 48 h (others). Unchecked sets, unrecognized names and mobility never count.
- **Targets** shows Monday–Sunday sets for push/pull/legs/core against targets scaled by experience and workout days, with per-muscle detail and the previous four weeks. Basis: weekly-volume dose–response research ([Schoenfeld et al. 2017](https://pubmed.ncbi.nlm.nih.gov/27433992/); [2022 review](https://pubmed.ncbi.nlm.nih.gov/35291645/)).
- **Log** shows total workouts, weekly goal, a streak of weeks meeting the goal, lifted volume, milestones, a month calendar and best lifts (Epley estimated 1RM). The finish screen calls out new personal records; a first-ever lift is a baseline, not a record.
- **Cloud backup**: verified users can back up/restore routines, calendar, history, goals and coach settings to `mobileWorkouts/{uid}` (revisioned transaction, 800 KB limit, owner-only rule). The in-progress session and today’s plan stay device-local; restore keeps them. **Deploy `firestore.rules` before using backup in production.**

- **During a workout** each exercise shows the last completed performance (“Last time · Nov 21: 3 × 12 @ 40 kg”), the coach’s reason when the session came from Today, and the form cue. Timed exercises get a hold timer: Start timer → Stop & log fills the measured seconds and checks the set; Cancel leaves it unchecked. The hold timer is screen-local (leaving the session cancels it) and uses the existing 1-second session clock, so it adds no disk writes.
- **Website:** Workouts now opens on Today, with Body and Targets beside Routines, My week and History, using the same shared coach logic. Coach settings and today’s plan are stored in the existing `workout-meta` record, so they follow signed-in web users across devices. Without a profile body weight, starting estimates use the latest weigh-in.

All coach logic is pure and shared by the app and the website. QA plan, defects found and results: [docs/qa/workout-coach-test-plan.md](qa/workout-coach-test-plan.md).

## Remaining checks and useful next improvements

1. Test on actual iPhone/Android builds: native keyboards, VoiceOver/TalkBack, SQLite disk failures, background/foreground, force-close/resume and enlarged text. Browser reload/persistence does not prove native SQLite behavior. The visual timer has no background notification, vibration or audio.
2. Extend the website’s last-performance hint to native and consider an optional “use last set” after observing real logging sessions. Add set copies prior values; Repeat resets checkmarks.
3. If users log long routines, show one exercise at a time or collapse completed exercises. Measure taps per set and time to begin before changing the flow.
4. For larger histories, move workout events to indexed SQLite rows instead of extending the app's single JSON record. There are bounded limits (100 routines, 40 exercises per routine, 50 sets per exercise, 3,000 scheduled items, 5,000 sessions); reaching a bound returns an error rather than silently dropping history.
5. Bring native storage up to the website’s account isolation and backup model before adding native cross-device sync. Native workouts inherit the existing per-installation workspace; sign-out does not separate native local records. Web signed-in records synchronize through its existing account collection; website/native synchronization is not implemented.

No Firebase deployment, app-store release or production rollout is part of this implementation.
