# Health merge and fitness goal tracking

**User scope:** Merge `feature/re-analysize-nutrient-goal`, resolve conflicts, and track workout consistency, strength (reps/load) and body weight. Publish the checked result to main, preserving the existing workout interface and food search.

**Architecture:** Keep Sakshi's health-aware nutrition implementation. Resolve Today/History using evaluated nutrition targets, retain food search and workout navigation, and preserve both health and workout validation. Add optional `tracking` to the existing workout data; website workout-meta stores it under the existing transaction/revision protection. Shared pure goal logic powers native and website displays. Existing records require no migration.

**Product choices:** One editable weekly completed-session target, one named strength goal (reps and load in the same completed set), and an optional body-weight goal with dated weigh-ins. Dates use local calendar days. A date has one correctable weigh-in. Canonical loads/weights are kg, with kg/lb entry/display. Body-weight targets are chosen by the user; the app does not prescribe a weight or pace. Progress is logged evidence, with missing measurements shown honestly. No changes from unrelated PR #4.

- [x] Resolve merge conflicts; run health, profile, workout and nutrition tests. Preserve malformed optional health data rather than deleting it on the next save.
- [x] Test and implement shared goals, measurement validation and progress calculations (week boundaries, future dates, checked sets, mixed units, gain/loss/maintenance, correction and corrupt restore).
- [x] Add goal editing, progress cards and weigh-in logging to native Goals & progress and website Progress; integrate workout entry points. Test backup and cloud record round trips.
- [x] Run full app/backend checks, rules/cloud emulator tests and all-platform exports. Browser-check goals, weigh-in correction/reload, preserved active workout and merged health screens. Mobile 184; website 20; backend 95; rules 90; cloud 7, all passing. Lint/typecheck/rules drift/build/exports pass.
- [x] Review and document evidence and remaining release checks. Fixed review findings using RED→GREEN tests: safe health restore, missing-age legacy cloud recovery and outstanding nutrient-review flag. Corrected outdated clinician-source test fixture; actual cloud tests pass.
- [x] Prepare the verified combined branch for main integration; the remote publication outcome is reported in the chat.

**Review focus:** No health data loss during restore/removal; no duplicate or unfinished workouts counted; strength requires reps and load in the same set; dates and kg/lb preserve meaning; account writes and backups preserve goals and measurements. Health controls are engineering features, not a HIPAA compliance certification.
