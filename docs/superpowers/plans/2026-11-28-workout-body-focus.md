# Workout body focus implementation plan

**Goal:** Show which body areas each workout and exercise focuses on in the existing native and website interfaces.

**Approach:** Shared display metadata derived from recognized exercise names, with small front/back vector body maps. Keep persisted workout records unchanged. Text labels accompany color highlights. Unknown or ambiguous custom movements must never acquire guessed targets.

**Scope:** Starter cards, saved routine cards, starter previews, exercise editors and active sessions. New starter examples use explicit chest-press and mobility names; existing records retain their names. No new dependency or tracking workflow.

- [x] Add meaningful tests for recognized movements, ambiguous/custom names, normalized spelling, mixed known/unknown routines and target deduplication. Missing-module RED → four tests GREEN.
- [x] Implement shared `workout-focus.ts` metadata and `workout-body-map.ts` vector paths.
- [x] Render maps and text labels in native and web components; integrate into existing entry points.
- [x] Run both complete test suites, lint, typechecks, web build and native exports. Check previews, custom fallback and active logging in the browser without changing the user's active session. Mobile 116/116; website 19/19; all checks and exports pass. Fixed the web SVG accessible-attribute warning during inspection.
- [x] Document limitations, review and capture screenshots. Fresh body-focus reviewer found no material issues. Publish with the branch update to PR #5.

**Review focus:** No anatomy inferred for ambiguous names; cardio means endurance rather than strength; unknown exercises do not silently disappear from summaries; front/back graphics fit narrow screens; existing logs and ongoing sessions remain intact.
