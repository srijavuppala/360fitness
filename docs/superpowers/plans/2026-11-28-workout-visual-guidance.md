# Workout visual guidance implementation plan

Goal: make the existing workout feature easier to discover and understand, as requested by the user.

Design: retain the green/ivory interface and current workout records. Open to saved workouts and illustrated starter cards, with the calendar as an explicit secondary view. Show a three-step Choose → Log → Finish guide. Preview starter exercises before a single Save & start action; keep Customize and Save for later available. Explain set/reps/optional weight with a clearly labelled example and make the set completion control visibly say Done. Category artwork is decorative context, not exercise-form instruction.

Approach: use four generated editorial illustrations bundled as compact JPEGs. This adds clearer content while preserving the existing domain and persistence. Photographic catalogs/video were considered but add network cost and catalog maintenance. A separate onboarding wizard adds more taps; inline help is easier to revisit.

Tasks:

- [x] Save generated artwork and provenance in apps/mobile/assets/workouts; reuse the same files in web.
- [x] Add mobile visual cards, starter preview and inline logging guide; change the default view while preserving explicit calendar/history deep links.
- [x] Mirror the same choices and guidance in web. Preserve optional weight and checked-set save behavior.
- [x] Run lint/typecheck/tests and exports. Verify actual image loading, preview/start, logging, week/history navigation and 320/390 px layout in the browser.
- [x] Update the existing feature branch, PR and screenshot evidence.

Review focus: no fabricated activity or automatic start from page load; illustrations have useful text alternatives; no clipped controls at narrow widths; disabled starts explain the current active workout; starter retries cannot create duplicate routines; route aliases preserve explicit week/history intent. UI changes are verified visually; no implementation-mirroring layout tests are added.

Review: fixed the misleading Saved completion label by using Done. Existing domain save/completion tests remain unchanged; actual preview-to-start-to-history interaction was verified in the browser. Visual layout checks cover images and narrow input controls.
