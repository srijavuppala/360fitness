# Workout coach — QA test plan and report

Senior test engineer pass over the workout coach (Today / Body / Targets / Log), its shared domain logic, the Firestore workout backup and the existing backend. Run on 2026-11-29 against the Expo web build and the Firestore emulator. All data is fictional.

## Summary

| Layer | Suite | Cases | Result |
| --- | --- | --- | --- |
| Backend logic | `apps/mobile/tests/qa-workout-coach.test.ts` (TC-D) | 54 | 54/54 pass in UTC, Chicago, Los Angeles, Tokyo, Auckland |
| Cloud backup helpers | `apps/mobile/tests/qa-workout-cloud.test.ts` (TC-C) | 7 | 7/7 pass |
| Firestore rules | `functions/test/firestore-rules.test.js` (TC-B) | 8 | 98/98 rule tests pass on the emulator |
| App E2E (Expo web) | `apps/mobile/tests/e2e/workouts.e2e.cjs` (TC-E) | 26 | 26/26 pass in Chromium at 390 px and 320 px |
| Website E2E | `apps/web/tests/e2e/coach.e2e.cjs` (TC-W) | 6 | 6/6 pass at 1280 px and 390 px |
| **Total** | | **101** | **all pass** |

Regression: mobile unit suite 256/256 (includes 11 coach unit tests), website 21/21 (includes a coach cloud-record round trip) + lint + production build, functions 95/95, mobile typecheck + lint + profile-rules drift check.

## Defects found and fixed

| # | Severity | Found by | Defect | Fix |
| --- | --- | --- | --- | --- |
| 1 | High | TC-E04, TC-E05 | Changing workout length or equipment cleared today’s plan, but the once-per-day build guard had already been used, so the Today tab stayed on “Building today’s workout…” forever. | Settings save and rebuild in one write; the guard resets whenever a valid plan exists. |
| 2 | High (prevented) | Code review of web storage | The website stores workout settings in a `workout-meta` record with a fixed key list; without adding `coach`, web users would lose coach settings and today’s plan after a cloud reload. | `coach` written and read in `workout-meta`; covered by a web round-trip unit test and TC-W04. |
| 3 | Medium | TC-E22 | Opening Log / Routines / My week left the selected tab chip clipped off-screen on web because the scroll ran before layout. | Scroll again on `onContentSizeChange`. |
| 4 | Medium | Website screenshot review, TC-W06 | Six-tab segmented control overflowed a 390 px phone by 84 px. | Segmented control scrolls horizontally on the workouts page. |
| 5 | Low | Website screenshot review | Coach title styling lost to a more specific `.section-top h2` rule. | More specific selector. |
| 6 | Low (a11y) | TC-E02 | Workout tab chips had no explicit label; on web the accessible name included the icon-font glyph. | Added `accessibilityLabel` to each tab. |
| 7 | Test-only | TZ re-run | The first coach unit fixture mixed a UTC start time with a local finish time, so in UTC+9/+13 a workout “finished before it started” (validation correctly rejected it). | Fixture uses local times. |

Environment note: Expo started with `CI=1` disables Metro file watching; two early E2E failures were against a stale bundle. Start the dev server without `CI=1` when iterating.

## How to run

```bash
cd apps/mobile && npm test                           # unit + QA logic suites
cd apps/mobile && npx expo start --web --port 8082   # then, in another shell:
cd apps/mobile && npm run test:e2e                   # app E2E (Playwright/Chromium)
cd apps/web && npm run dev                           # then, in another shell:
cd apps/web && npm run test:e2e                      # website E2E
cd functions && npm run test:rules                   # Firestore rules on the emulator (needs Java)
```

`E2E_URL` overrides the app URL; `E2E_SHOTS=<dir>` saves app screenshots. Evidence: `apps/mobile/qa/workout-coach/` and `apps/web/qa/workout-coach/`.

## Backend logic (TC-D)

| ID | Case | Result |
| --- | --- | --- |
| TC-D01 | recovery ignores unchecked sets | Pass |
| TC-D02 | recovery ignores sessions older than 72 hours | Pass |
| TC-D03 | recovery is unit-independent (set-based, not load-based) | Pass |
| TC-D04 | custom unrecognized exercises never change recovery | Pass |
| TC-D05 | back-dated logs count from that day | Pass |
| TC-D06 | cardio counts only as assisting work; mobility counts nothing | Pass |
| TC-D07 | recovery never goes below 0 even with extreme volume | Pass |
| TC-D08 | Sunday belongs to the week that started Monday | Pass |
| TC-D09 | weekly-goal tracking overrides coach days and scaling is capped | Pass |
| TC-D10 | overshooting one group does not inflate overall progress | Pass |
| TC-D11 | zero-load logs never yield NaN or a zero prescription | Pass |
| TC-D12 | bodyweight reps are capped at top of range + 8 | Pass |
| TC-D13 | timed holds are capped at 300 seconds | Pass |
| TC-D14 | strength goal uses 4–6 reps for compounds and longer rest | Pass |
| TC-D15 | pound loads use 5 lb / 2.5 lb increments | Pass |
| TC-D16 | progression reads the most recent session, not the heaviest | Pass |
| TC-D17 | unchecked sets are excluded from exercise history | Pass |
| TC-D18 | 20-minute sessions use 3 exercises × 2 sets | Pass |
| TC-D19 | 75-minute sessions are capped at 8 exercises | Pass |
| TC-D20 | bodyweight setting never suggests dumbbell or gym movements | Pass |
| TC-D21 | dumbbell setting never suggests gym-only machines | Pass |
| TC-D22 | core work is never first and appears at most once | Pass |
| TC-D23 | generated ids are valid, unique and the plan passes validation | Pass |
| TC-D24 | wall push-up/chair squat only offered to beginners | Pass |
| TC-D25 | same seed = same plan; different days vary the selection | Pass |
| TC-D26 | excluding every chest move still yields a valid push plan | Pass |
| TC-D27 | a performance plan uses the logged weight for familiar lifts | Pass |
| TC-D28 | swap options exclude anything already in the plan | Pass |
| TC-D29 | swapping to an unknown catalog id is rejected without changes | Pass |
| TC-D30 | the last exercise cannot be removed | Pass |
| TC-D31 | excluding the same exercise twice does not duplicate it | Pass |
| TC-D32 | starting a plan resets checks and does not create a routine | Pass |
| TC-D33 | discarding a started plan reports  | Pass |
| TC-D34 | days/week edits keep the plan; focus/goal edits rebuild it | Pass |
| TC-D35 | settings changes never discard a plan that is already started | Pass |
| TC-D36 | validation rejects a plan containing completed sets | Pass |
| TC-D37 | validation rejects notes pointing at unknown catalog ids or oversized reasons | Pass |
| TC-D38 | legacy saved state without coach data still opens | Pass |
| TC-D39 | coach settings and plan survive a save/load round trip | Pass |
| TC-D40 | corrupted coach settings are rejected instead of silently reset | Pass |
| TC-D41 | PRs compare across units (lb log vs kg log) | Pass |
| TC-D42 | timed and bodyweight sets never create PRs | Pass |
| TC-D43 | stats exclude future-dated sessions | Pass |
| TC-D44 | a missed week breaks the streak but keeps best streak | Pass |
| TC-D45 | calendar grids handle February and leap years | Pass |
| TC-D46 | month navigation crosses year boundaries | Pass |
| TC-D47 | duration estimate grows with sets and rest | Pass |
| TC-D48 | muscle lookup is case/space-insensitive and cached consistently | Pass |
| TC-D49 | profile body weight accepts only 25–350 kg numeric strings | Pass |
| TC-D50 | identical sets collapse to  | Pass |
| TC-D51 | mixed sets list each set; bodyweight shows reps only | Pass |
| TC-D52 | timed sets format in seconds | Pass |
| TC-D53 | last performance uses the newest completed sets, case-insensitively | Pass |
| TC-D54 | coach body weight prefers the profile, then the newest weigh-in | Pass |

## Cloud backup helpers (TC-C)

| ID | Case | Result |
| --- | --- | --- |
| TC-C01 | backup strips the live session and today | Pass |
| TC-C02 | a valid cloud document round-trips | Pass |
| TC-C03 | malformed cloud documents are rejected | Pass |
| TC-C04 | cloud documents carrying an active session or plan are rejected | Pass |
| TC-C05 | restore keeps this device | Pass |
| TC-C06 | restore unlinks an active session whose calendar slot is gone | Pass |
| TC-C07 | oversized histories fail with a clear message instead of a partial upload | Pass |

## Firestore rules — `mobileWorkouts/{uid}` (TC-B)

| ID | Case | Result |
| --- | --- | --- |
| TC-B01 | lets a verified owner create revision 1 and read it back | Pass |
| TC-B02 | denies other accounts, anonymous and unverified owners | Pass |
| TC-B03 | denies unauthenticated access entirely | Pass |
| TC-B04 | requires create at revision 1 and +1 increments afterwards | Pass |
| TC-B05 | keeps the generation immutable across updates | Pass |
| TC-B06 | rejects oversized or non-string payloads and empty payloads | Pass |
| TC-B07 | rejects unknown fields, other schema versions, forged timestamps and bad generations | Pass |
| TC-B08 | lets the verified owner delete their backup | Pass |

## App E2E (TC-E)

| ID | Case | Result |
| --- | --- | --- |
| TC-E01 | new user sees a generated full-body workout without console errors | Pass |
| TC-E02 | tab bar exposes six labelled tabs and updates the URL | Pass |
| TC-E03 | after yesterday | Pass |
| TC-E04 | shortening to 20 minutes rebuilds a 3-exercise workout | Pass |
| TC-E05 | bodyweight equipment produces no loaded exercises | Pass |
| TC-E06 | Switch → Leg day changes the focus | Pass |
| TC-E07 | swapping an exercise replaces it in place | Pass |
| TC-E08 | removing an exercise shortens today | Pass |
| TC-E09 |  | Pass |
| TC-E10 | shuffle keeps the same focus | Pass |
| TC-E11 |  | Pass |
| TC-E12 | full journey: start → check a set → finish → Today shows done → Log counts it | Pass |
| TC-E13 | a started plan is locked (no swap/switch) and offers Resume | Pass |
| TC-E14 | Body tab reflects recent leg training as fatigued | Pass |
| TC-E15 | Targets tab shows four groups and expands muscle detail | Pass |
| TC-E16 | today | Pass |
| TC-E17 | legacy /workouts?view=history link lands on Log | Pass |
| TC-E18 | Log calendar and best lifts reflect seeded history | Pass |
| TC-E19 | new users see the calibration explainer | Pass |
| TC-E20 | Log shows the cloud backup card with a safe offline state | Pass |
| TC-E21 | every tab fits a 320 px phone without horizontal overflow | Pass |
| TC-E22 | the selected tab chip is scrolled into view | Pass |
| TC-E23 | session shows last-time hints, first-time notice and form cues | Pass |
| TC-E24 | hold timer logs the timed set with measured seconds | Pass |
| TC-E25 | cancelling the hold timer leaves the set unchecked | Pass |
| TC-E26 | a coach session carries the coach | Pass |

## Website E2E (TC-W)

| ID | Case | Result |
| --- | --- | --- |
| TC-W01 | Today is the default view and avoids yesterday | Pass |
| TC-W02 | Switch → Leg day updates the plan | Pass |
| TC-W03 | settings rebuild the workout immediately (no stuck state) | Pass |
| TC-W04 | swap replaces the exercise and the coach persists across reload | Pass |
| TC-W05 | Body and Targets reflect the logged leg day | Pass |
| TC-W06 | coach views fit a 390 px phone without horizontal overflow | Pass |

## Not covered (manual / release checks)

- Physical iPhone/Android: native keyboard, SQLite persistence, background/foreground, VoiceOver/TalkBack reading order.
- Live Firebase project: Google sign-in, App Check, the deployed `mobileWorkouts` rule (rules must be deployed before the backup button works in production).
- Training recommendations are general guidance; no clinical or coaching validation was performed.
