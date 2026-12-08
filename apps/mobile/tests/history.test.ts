import assert from "node:assert/strict";
import { test } from "node:test";
import { groupByDay } from "../src/features/diary/logic/history";

test("groupByDay makes one section per day and keeps the order", () => {
  const rows = [
    { id: "1", date: "2026-12-08" },
    { id: "2", date: "2026-12-08" },
    { id: "3", date: "2026-12-06" },
    { id: "4", date: "2026-12-01" },
    { id: "5", date: "2026-12-01" },
  ];
  assert.deepEqual(
    groupByDay(rows).map((g) => [g.date, g.items.map((r) => r.id)]),
    [
      ["2026-12-08", ["1", "2"]],
      ["2026-12-06", ["3"]],
      ["2026-12-01", ["4", "5"]],
    ],
  );
  assert.deepEqual(groupByDay([]), []);
});
