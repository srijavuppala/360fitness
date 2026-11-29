/**
 * Website E2E for the workout coach views (QA TC-W01..).
 *   npm run dev            # in another terminal (http://127.0.0.1:5173)
 *   npm run test:e2e
 */
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const path = require("node:path");
const { after, before, test } = require("node:test");
const { chromium } = require("playwright");

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:5173";
const KEY = "fitness360.website.v1";
const seed = execFileSync("npx", ["tsx", "tests/e2e/seed.ts"], {
  cwd: path.join(__dirname, "../.."),
  encoding: "utf8",
});
let browser;
before(async () => (browser = await chromium.launch()));
after(async () => browser?.close());

async function openWorkouts(view = "", width = 1280) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(String(e)));
  await page.addInitScript(
    ([key, s]) => {
      if (!sessionStorage.getItem("e2e")) {
        localStorage.setItem(key, s);
        sessionStorage.setItem("e2e", "1");
      }
    },
    [KEY, seed],
  );
  await page.goto(`${BASE}/app/workouts${view ? `?view=${view}` : ""}`, {
    waitUntil: "networkidle",
  });
  return page;
}
const workouts = (page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key)).workouts, KEY);

test("TC-W01 Today is the default view and avoids yesterday's leg day", async () => {
  const page = await openWorkouts();
  await page.locator(".coach-title").waitFor();
  const title = await page.locator(".coach-title").innerText();
  assert.ok(!/Leg day|Lower body/.test(title), title);
  assert.ok(
    (await page.getByRole("button", { name: /^Options for / }).count()) >= 4,
  );
  assert.deepEqual(page.errors, []);
  await page.close();
});

test("TC-W02 Switch → Leg day updates the plan", async () => {
  const page = await openWorkouts();
  await page.getByRole("button", { name: "Switch workout focus" }).click();
  await page.getByRole("button", { name: /^Leg day/ }).click();
  await page.locator(".coach-title", { hasText: "Leg day" }).waitFor();
  assert.equal((await workouts(page)).coach.plan.focus, "legs");
  await page.close();
});

test("TC-W03 settings rebuild the workout immediately (no stuck state)", async () => {
  const page = await openWorkouts();
  await page.locator(".coach-title").waitFor();
  await page.getByRole("button", { name: /^Workout length/ }).click();
  await page
    .getByRole("combobox", { name: /^Workout length/ })
    .selectOption("20");
  await page.waitForFunction(
    () =>
      document.querySelectorAll('[aria-label^="Options for "]').length === 3,
  );
  await page.close();
});

test("TC-W04 swap replaces the exercise and the coach persists across reload", async () => {
  const page = await openWorkouts();
  const first = page.getByRole("button", { name: /^Options for / }).first();
  const before = (await first.getAttribute("aria-label")).replace(
    "Options for ",
    "",
  );
  await first.click();
  const option = page.getByRole("button", { name: /^Swap for / }).first();
  const target = (await option.getAttribute("aria-label")).replace(
    "Swap for ",
    "",
  );
  await option.click();
  await page.getByRole("button", { name: `Options for ${target}` }).waitFor();
  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("button", { name: `Options for ${target}` }).waitFor();
  assert.equal(
    await page.getByRole("button", { name: `Options for ${before}` }).count(),
    0,
  );
  await page.close();
});

test("TC-W05 Body and Targets reflect the logged leg day", async () => {
  const page = await openWorkouts("body");
  assert.ok(
    await page.getByLabel(/^Glutes \d+% recovered, Fatigued/).isVisible(),
  );
  await page.goto(`${BASE}/app/workouts?view=targets`, {
    waitUntil: "networkidle",
  });
  for (const g of ["Push muscles", "Pull muscles", "Leg muscles", "Core"])
    await page.getByLabel(new RegExp(`^${g}:`)).waitFor();
  await page.close();
});

test("TC-W06 coach views fit a 390 px phone without horizontal overflow", async () => {
  const page = await openWorkouts("", 390);
  for (const view of ["", "body", "targets", "routines", "week", "history"]) {
    await page.goto(`${BASE}/app/workouts${view ? `?view=${view}` : ""}`, {
      waitUntil: "networkidle",
    });
    await page.waitForTimeout(300);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    assert.ok(overflow <= 0, `${view || "today"} overflows by ${overflow}px`);
  }
  await page.close();
});
