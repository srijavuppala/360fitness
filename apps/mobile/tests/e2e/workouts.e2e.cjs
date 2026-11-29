/**
 * Browser E2E for the Workouts tab (QA TC-E01..). Runs against the Expo web
 * dev server with fictional seeded data.
 *
 *   npx expo start --web --port 8082   # in another terminal
 *   node --test tests/e2e/workouts.e2e.cjs
 *
 * Env: E2E_URL (default http://localhost:8082), E2E_SHOTS (screenshot dir).
 */
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const path = require("node:path");
const { after, before, test } = require("node:test");
const { chromium } = require("playwright");

const URL = process.env.E2E_URL ?? "http://localhost:8082";
const SHOTS = process.env.E2E_SHOTS;
const root = path.join(__dirname, "../..");
const seeds = {};
function seed(mode) {
  seeds[mode] ??= execFileSync("npx", ["tsx", "tests/e2e/seed.ts", mode], {
    cwd: root,
    encoding: "utf8",
  });
  return seeds[mode];
}
let browser;
before(async () => {
  browser = await chromium.launch();
});
after(async () => browser?.close());

async function open(mode = "empty", view = "today", width = 390) {
  const context = await browser.newContext({
    viewport: { width, height: 844 },
  });
  const page = await context.newPage();
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && page.errors.push(m.text()));
  await page.addInitScript((s) => {
    if (!sessionStorage.getItem("e2e-seeded")) {
      localStorage.setItem("fitness360-demo-v1", s);
      sessionStorage.setItem("e2e-seeded", "1");
    }
  }, seed(mode));
  await page.goto(`${URL}/training?view=${view}`, {
    waitUntil: "networkidle",
    timeout: 120000,
  });
  return page;
}
const done = (page) => page.context().close();
const shot = (page, name) =>
  SHOTS && page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
const heroTitle = (page) =>
  page.getByText("TODAY’S WORKOUT").locator("xpath=following-sibling::*[1]");
async function exerciseNames(page) {
  const buttons = page.getByRole("button", { name: /^Options for / });
  await buttons.first().waitFor();
  return (
    await buttons.evaluateAll((els) =>
      els.map((e) => e.getAttribute("aria-label")),
    )
  ).map((l) => l.replace("Options for ", ""));
}
async function stored(page) {
  return page.evaluate(
    () => JSON.parse(localStorage.getItem("fitness360-demo-v1")).workouts,
  );
}

test("TC-E01 new user sees a generated full-body workout without console errors", async () => {
  const page = await open();
  await page.getByText("Full body").first().waitFor();
  const names = await exerciseNames(page);
  assert.ok(names.length >= 4, names.join());
  assert.ok(
    await page.getByRole("button", { name: "Start workout" }).isVisible(),
  );
  assert.deepEqual(page.errors, []);
  await shot(page, "e01-today-new-user");
  await done(page);
});

test("TC-E02 tab bar exposes six labelled tabs and updates the URL", async () => {
  const page = await open();
  // The app's bottom navigation also uses role=tab; count only workout tabs.
  const names = ["Today", "Body", "Targets", "Log", "Routines", "My week"];
  for (const name of names)
    assert.equal(
      await page.getByRole("tab", { name, exact: true }).count(),
      1,
      name,
    );
  await page.getByRole("tab", { name: "Body" }).click();
  await page.waitForURL(/view=body/);
  assert.equal(
    await page.getByRole("tab", { name: "Body" }).getAttribute("aria-selected"),
    "true",
  );
  await done(page);
});

test("TC-E03 after yesterday's leg day the coach avoids another leg day", async () => {
  const page = await open("history");
  await heroTitle(page).waitFor();
  const title = await heroTitle(page).innerText();
  assert.ok(!/Leg day|Lower body/.test(title), title);
  await done(page);
});

test("TC-E04 shortening to 20 minutes rebuilds a 3-exercise workout", async () => {
  const page = await open();
  await exerciseNames(page);
  await page.getByRole("button", { name: /Workout length/ }).click();
  await page.getByRole("button", { name: "20 min", exact: true }).click();
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await page.waitForFunction(
    () =>
      document.querySelectorAll('[aria-label^="Options for "]').length === 3,
  );
  assert.equal((await stored(page)).coach.minutes, 20);
  await done(page);
});

test("TC-E05 bodyweight equipment produces no loaded exercises", async () => {
  const page = await open();
  await exerciseNames(page);
  await page.getByRole("button", { name: /^Equipment/ }).click();
  await page.getByRole("button", { name: "Bodyweight", exact: true }).click();
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await page.waitForFunction(
    () =>
      JSON.parse(localStorage.getItem("fitness360-demo-v1")).workouts.coach
        .plan,
  );
  const plan = (await stored(page)).coach.plan;
  assert.ok(
    plan.routine.exercises.every((e) => e.sets.every((s) => s.weight === null)),
  );
  await done(page);
});

test("TC-E06 Switch → Leg day changes the focus", async () => {
  const page = await open("history");
  await page.getByRole("button", { name: "Switch workout focus" }).click();
  await page.getByRole("button", { name: /^Leg day/ }).click();
  await page.getByText("Leg day").first().waitFor();
  assert.equal((await stored(page)).coach.plan.focus, "legs");
  await done(page);
});

test("TC-E07 swapping an exercise replaces it in place", async () => {
  const page = await open();
  const [first] = await exerciseNames(page);
  await page.getByRole("button", { name: `Options for ${first}` }).click();
  await page.getByRole("button", { name: "Swap exercise" }).click();
  const option = page.getByRole("button", { name: /^Swap for / }).first();
  const target = (await option.getAttribute("aria-label")).replace(
    "Swap for ",
    "",
  );
  await option.click();
  await page.getByRole("button", { name: `Options for ${target}` }).waitFor();
  const names = await exerciseNames(page);
  assert.equal(names[0], target);
  assert.ok(!names.includes(first));
  await done(page);
});

test("TC-E08 removing an exercise shortens today's list", async () => {
  const page = await open();
  const names = await exerciseNames(page);
  await page.getByRole("button", { name: `Options for ${names[1]}` }).click();
  await page.getByRole("button", { name: "Remove from today" }).click();
  await page.waitForFunction(
    (n) =>
      document.querySelectorAll('[aria-label^="Options for "]').length === n,
    names.length - 1,
  );
  await done(page);
});

test("TC-E09 'Don't recommend again' excludes the exercise in settings", async () => {
  const page = await open();
  const names = await exerciseNames(page);
  await page.getByRole("button", { name: `Options for ${names[0]}` }).click();
  await page.getByRole("button", { name: "Don’t recommend again" }).click();
  await page.waitForFunction(
    () =>
      JSON.parse(localStorage.getItem("fitness360-demo-v1")).workouts.coach
        .excluded.length === 1,
  );
  await done(page);
});

test("TC-E10 shuffle keeps the same focus", async () => {
  const page = await open("history");
  await heroTitle(page).waitFor();
  const before = (await stored(page)).coach.plan.focus;
  await page.getByRole("button", { name: "Shuffle exercises" }).click();
  await page.waitForTimeout(500);
  assert.equal((await stored(page)).coach.plan.focus, before);
  await done(page);
});

test("TC-E11 'Save as routine' adds a reusable routine", async () => {
  const page = await open();
  await exerciseNames(page);
  await page.getByRole("button", { name: "Save as routine" }).click();
  await page.getByText("Saved to your routines.").waitFor();
  await page.getByRole("tab", { name: "Routines" }).click();
  await page
    .getByText(/Full body · /)
    .first()
    .waitFor();
  assert.equal((await stored(page)).routines.length, 1);
  await done(page);
});

test("TC-E12 full journey: start → check a set → finish → Today shows done → Log counts it", async () => {
  const page = await open();
  const [first] = await exerciseNames(page);
  await page.getByRole("button", { name: "Start workout" }).click();
  await page.waitForURL(/workout-session/);
  // The set toggle is exposed as a checkbox.
  const check = page.getByRole("checkbox", { name: `Complete ${first} set 1` });
  await check.click();
  await page.waitForFunction(() =>
    document.querySelector('[aria-checked="true"]'),
  );
  await page.getByRole("button", { name: "Finish workout" }).click();
  const minutes = page.getByLabel("Actual duration (minutes)");
  await minutes.fill("30");
  await page.getByRole("button", { name: "Save completed workout" }).click();
  await page.getByText("Workout saved").first().waitFor();
  await shot(page, "e12-finished");
  await page.goto(`${URL}/training?view=today`, { waitUntil: "networkidle" });
  await page.getByText("Done for today. Nice work.").waitFor();
  await page.getByRole("tab", { name: "Log" }).click();
  await page.getByLabel(/^Workouts: 1/).waitFor();
  const data = await stored(page);
  assert.equal(data.sessions.length, 1);
  assert.equal(data.active, undefined);
  assert.deepEqual(page.errors, []);
  await done(page);
});

test("TC-E13 a started plan is locked (no swap/switch) and offers Resume", async () => {
  const page = await open();
  await exerciseNames(page);
  await page.getByRole("button", { name: "Start workout" }).click();
  await page.waitForURL(/workout-session/);
  await page.goto(`${URL}/training?view=today`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Resume workout" }).waitFor();
  assert.equal(
    await page.getByRole("button", { name: "Switch workout focus" }).count(),
    0,
  );
  assert.equal(
    await page.getByRole("button", { name: /^Options for / }).count(),
    0,
  );
  await done(page);
});

test("TC-E14 Body tab reflects recent leg training as fatigued", async () => {
  const page = await open("history", "body");
  await page.getByText("Muscle recovery").waitFor();
  assert.ok(
    await page.getByLabel(/^Glutes \d+% recovered, Fatigued/).isVisible(),
  );
  assert.ok(await page.getByLabel(/^Chest 100% recovered, Ready/).isVisible());
  await shot(page, "e14-body");
  await done(page);
});

test("TC-E15 Targets tab shows four groups and expands muscle detail", async () => {
  const page = await open("history", "targets");
  for (const g of ["Push muscles", "Pull muscles", "Leg muscles", "Core"])
    await page.getByRole("button", { name: new RegExp(`^${g}:`) }).waitFor();
  await page.getByRole("button", { name: /^Leg muscles:/ }).click();
  await page.getByText("Hamstrings", { exact: true }).waitFor();
  await done(page);
});

test("TC-E16 today's plan and settings persist across reload", async () => {
  const page = await open();
  const names = await exerciseNames(page);
  await page.reload({ waitUntil: "networkidle" });
  assert.deepEqual(await exerciseNames(page), names);
  await done(page);
});

test("TC-E17 legacy /workouts?view=history link lands on Log", async () => {
  const page = await open();
  await page.goto(`${URL}/workouts?view=history`, { waitUntil: "networkidle" });
  await page.getByText("Milestones").waitFor();
  assert.match(page.url(), /view=log/);
  await done(page);
});

test("TC-E18 Log calendar and best lifts reflect seeded history", async () => {
  const page = await open("history", "log");
  await page.getByText("Best lifts").waitFor();
  assert.ok(await page.getByText("Barbell bench press").first().isVisible());
  assert.ok(await page.getByLabel(/^Workouts: 2/).isVisible());
  await shot(page, "e18-log");
  await done(page);
});

test("TC-E19 new users see the calibration explainer", async () => {
  const page = await open();
  await page.getByText("CALIBRATION").waitFor();
  await done(page);
});

test("TC-E20 Log shows the cloud backup card with a safe offline state", async () => {
  const page = await open("empty", "log");
  await page.getByText("Cloud backup").waitFor();
  assert.ok(
    await page
      .getByText(/Firebase hasn’t been connected|Sign in and verify|Connecting/)
      .first()
      .isVisible(),
  );
  await done(page);
});

test("TC-E21 every tab fits a 320 px phone without horizontal overflow", async () => {
  const page = await open("history", "today", 320);
  for (const view of ["today", "body", "targets", "log", "routines", "week"]) {
    await page.goto(`${URL}/training?view=${view}`, {
      waitUntil: "networkidle",
    });
    await page.waitForTimeout(400);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    assert.ok(overflow <= 0, `${view} overflows by ${overflow}px`);
  }
  await done(page);
});

test("TC-E22 the selected tab chip is scrolled into view", async () => {
  const page = await open("empty", "log");
  await page.getByText("Milestones").waitFor();
  await page.waitForTimeout(500);
  const box = await page.getByRole("tab", { name: "Log" }).boundingBox();
  assert.ok(box && box.x >= 0 && box.x + box.width <= 390, JSON.stringify(box));
  await done(page);
});

async function startSeedRoutine(page) {
  await page.getByRole("button", { name: "Start workout" }).first().click();
  await page.waitForURL(/workout-session/);
}

test("TC-E23 session shows last-time hints, first-time notice and form cues", async () => {
  const page = await open("routine", "routines");
  await startSeedRoutine(page);
  await page.getByText(/Last time · .*: 3 × 12 @ 40 kg/).waitFor();
  await page
    .getByText("First time logging this — go by feel and adjust.")
    .waitFor();
  await page.getByText(/Feet planted, shoulder blades pinched/).waitFor();
  await shot(page, "e23-session-guidance");
  assert.deepEqual(page.errors, []);
  await done(page);
});

test("TC-E24 hold timer logs the timed set with measured seconds", async () => {
  const page = await open("routine", "routines");
  await startSeedRoutine(page);
  await page
    .getByRole("button", { name: "Start timer for Plank set 1" })
    .click();
  await page.getByText("HOLDING · SET 1").waitFor();
  await page.waitForTimeout(2300);
  await page.getByText("Target reached — keep going or stop").waitFor();
  await shot(page, "e24-hold-timer");
  await page.getByRole("button", { name: "Stop and log Plank" }).click();
  await page
    .getByRole("button", { name: "Start timer for Plank set 2" })
    .waitFor();
  const plank = (await stored(page)).active.exercises.find(
    (e) => e.name === "Plank",
  );
  assert.equal(plank.sets[0].completed, true);
  assert.ok(
    plank.sets[0].seconds >= 2 && plank.sets[0].seconds <= 10,
    String(plank.sets[0].seconds),
  );
  assert.equal(plank.sets[1].completed, false);
  await done(page);
});

test("TC-E25 cancelling the hold timer leaves the set unchecked", async () => {
  const page = await open("routine", "routines");
  await startSeedRoutine(page);
  await page
    .getByRole("button", { name: "Start timer for Plank set 1" })
    .click();
  await page.getByRole("button", { name: "Cancel hold timer" }).click();
  await page
    .getByRole("button", { name: "Start timer for Plank set 1" })
    .waitFor();
  const plank = (await stored(page)).active.exercises.find(
    (e) => e.name === "Plank",
  );
  assert.ok(plank.sets.every((s) => !s.completed));
  await done(page);
});

test("TC-E26 a coach session carries the coach's reason for each exercise", async () => {
  const page = await open();
  await exerciseNames(page);
  await page.getByRole("button", { name: "Start workout" }).click();
  await page.waitForURL(/workout-session/);
  // Today stays mounted (hidden) behind the session; match visible text only.
  await page
    .getByText(/Starting estimate|Bodyweight · find a pace/)
    .locator("visible=true")
    .first()
    .waitFor();
  await done(page);
});
