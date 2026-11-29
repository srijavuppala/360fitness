# Original app workout integration

User direction: develop workouts end to end and add them to the original app interface. Continue the existing `feature/workout-planner` branch and PR, using the already agreed lightweight scope.

## Design and decisions

The production build targets `apps/web`, while the first implementation targets `apps/mobile`. Reuse the pure workout domain in both. Add a Workouts destination to the existing website sidebar/mobile menu, a workout summary/action on Overview, and workout totals/history on Progress. Keep the website's current typography, colors, cards and dialogs. Add a visible native Workouts tab while preserving the existing workout entry URLs.

Persist web workouts within its existing guest/account workspace. Include them in existing JSON backup/restore, and serialize connected workouts as per-record Firestore data under the current owner path. Use conditional transaction checks to reject stale connected writes rather than overwrite another device's session. Do not silently share the distinct mobile/web local workspaces. Real cloud smoke testing requires configured credentials; report this boundary explicitly.

Web session edits remain local until Save progress or a completed set/action; the UI must retain invalid/failed edits. Always commit valid current form values before checking a set, pausing or finishing. Timestamp timers, completion IDs and calendar operation IDs use the existing domain. Provide an explicit review/finish step, actual duration/date, resumable active session, repeat, edit/delete logs and reusable routines. Keep planning separate from completion and food allowances unchanged. Do not add an AI or media dependency.

## Tasks

- [x] Add failing web tests for legacy compatibility, backup/cloud round trips, changed-record boundaries, completion atomicity and stale-write rejection. Extend model and transaction adapter; run tests.
- [x] Build reusable web workout fields/routine editor, weekly planner, session logger and history using the shared domain. Register app routes/navigation and Overview/Plan/Progress integration.
- [x] Add native Workouts tab, preserve `/workouts` entry link and history routing. Run mobile checks.
- [x] Run full web checks, mobile checks/exports and browser acceptance from the original app navigation, including reload, invalid input, scheduling and finish/history at desktop/phone widths. Backup/cloud round trips verified in tests; OS download and file-picker acceptance remains manual.
- [x] Update docs and existing PR with exact verification and remaining live-cloud/native boundaries.

## Review focus

Failed writes must preserve text; a stale account/device must not overwrite a newer session; finish removes the active record and adds history atomically; guest/account switch must never carry an editor into the other workspace; changing routines must preserve log snapshots and backup data.
