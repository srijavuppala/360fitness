import assert from "node:assert/strict";
import { test } from "node:test";
import {
  visibleNotes,
  visibleNotices,
} from "../src/features/nutrition/logic/estimateNotes";
import { noticeText } from "../src/features/health/logic/healthCopy";
import { ESTIMATE_DISCLAIMER } from "../src/features/health/logic/healthCopy";

test("the 'pace was slowed' note is hidden, other notes stay", () => {
  const notes = [
    "That pace was slowed to about 0.27 kg a week, the most this plan supports.",
    "Your target weight is below a typical healthy range for your height. Talk it over with your doctor.",
  ];
  assert.deepEqual(visibleNotes(notes), [notes[1]]);
  assert.deepEqual(visibleNotes([]), []);
});

test("conditions with no extra wording add no notice", () => {
  assert.equal(noticeText["general-condition"], "");
  assert.deepEqual(visibleNotices(["general-condition"]), []);
  assert.deepEqual(visibleNotices(["kidney", "general-condition"]), ["kidney"]);
});

test("diabetes and kidney notices are shown", () => {
  assert.deepEqual(visibleNotices(["kidney", "sensitive"]), [
    "kidney",
    "sensitive",
  ]);
});

test("the 'no health information' notice can be hidden where it is said elsewhere", () => {
  assert.deepEqual(visibleNotices(["unknown"]), ["unknown"]);
  assert.deepEqual(visibleNotices(["unknown"], { hideUnknown: true }), []);
});

test("the wording is short and never mentions things the app doesn't have", () => {
  const all = [...Object.values(noticeText), ESTIMATE_DISCLAIMER].join(" ");
  assert.doesNotMatch(all, /dietitian|care team|dialysis|doctor’s numbers|\*/i);
  for (const text of Object.values(noticeText))
    assert.ok(text.length <= 130, text);
  assert.match(ESTIMATE_DISCLAIMER, /not medical advice/);
  assert.match(ESTIMATE_DISCLAIMER, /consult your doctor/i);
});
