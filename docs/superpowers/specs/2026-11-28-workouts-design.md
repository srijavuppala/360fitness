# Lightweight workout layer

User request: add workouts to the current 360 Fitness app, build and check the complete flow, and explain usability and efficiency. Follow-up confirms reusable routines, weekly scheduling, set/reps/weight or duration logging, a rest timer and workout history ("all the above").

## Approach

Extend the existing Expo/React Native app and its browser preview. Use its UI, Expo Router and serialized local persistence. A cloud-backed generated coaching product was considered; offline routine planning and logging better match the requested lightweight experience. This is the implementation choice, not a claim of a new cloud service. The independent companion website remains a separate product.

## Experience

- My Plan links to Workouts. Today shows Start/Resume and today's planned workout. History links to workout history.
- Workouts has Week, Routines and History views. Offer editable examples for home strength, gym strength, walking and mobility; custom exercises work without catalog/network dependencies.
- Routine editor supports names, strength or timed exercises, sets, reps, optional load with kg/lb, rest duration, reorder/remove and duplicate routines.
- Weekly calendar supports scheduling, rescheduling, skip/undo and removal. Planning never logs completed activity.
- Start copies a routine into one active session. Log each set, add/remove sets, pause/resume, rest and save for later. Persist inputs on blur and all set actions; show save errors. Typed values remain visible if a write fails. No second active session.
- Finish explicitly reviews actual duration and completed sets. Only completed sets count. A partial session may be completed; an empty session cannot. Completed history is immutable with respect to template changes. History supports reviewing and deleting a mistaken log, plus repeating a session.
- No change to nutrition allowances and no inferred calories burned.

## Data and integrity

Add optional versioned `workouts` to the existing local AppState; older saved state remains valid. Keep routines, dated schedule, a single active snapshot, completed snapshots and unit preference. Validate restored data, finite bounded numbers, unique IDs, real calendar dates and valid state transitions. Stable active-session IDs make repeated completion idempotent. Serialize writes using the existing store and commit UI state only after persistence succeeds. Use timestamp-based timers so background/reloads do not drift; no per-second disk writes. Pause stops both workout and rest countdown. Changing display units converts loads rather than relabelling them. Deleting routines removes future references but preserves completed snapshots.

## Checks and boundaries

Domain tests: snapshots, retries, invalid input, scheduling/date math, pause/resume/rest, units, summaries, deleting logs and legacy restore. Run full mobile tests, lint, typecheck and web/native bundle exports. Browser-check mobile widths and reload/resume. Native SQLite/background behavior still needs physical-device acceptance. Local workout records share the app's existing per-installation storage; no cloud backup or automatic mobile/website synchronization is added.
