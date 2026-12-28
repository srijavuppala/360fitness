import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  addDays,
  dayLabel,
  toDay,
  weekDays,
  weekLabel,
} from "../src/shared/lib/dates";

describe("dates", () => {
  it("formats local days", () => {
    assert.equal(toDay(new Date(2026, 11, 7, 23, 59)), "2026-12-07");
    assert.equal(addDays("2026-12-31", 1), "2027-01-01");
    assert.equal(addDays("2026-03-01", -1), "2026-02-28");
  });

  it("builds Monday-to-Sunday weeks", () => {
    assert.deepEqual(weekDays("2026-12-09"), [
      "2026-12-07",
      "2026-12-08",
      "2026-12-09",
      "2026-12-10",
      "2026-12-11",
      "2026-12-12",
      "2026-12-13",
    ]);
    assert.equal(weekDays("2026-12-13")[0], "2026-12-07");
    assert.equal(weekLabel("2026-12-07"), "Dec 7 – Dec 13, 2026");
  });

  it("labels days relative to today", () => {
    assert.equal(dayLabel("2026-12-07", "2026-12-07"), "Today, Dec 7");
    assert.equal(dayLabel("2026-12-06", "2026-12-07"), "Yesterday, Dec 6");
    assert.equal(dayLabel("2026-12-08", "2026-12-07"), "Tomorrow, Dec 8");
    assert.equal(dayLabel("2026-12-10", "2026-12-07"), "Thu, Dec 10");
  });
});
