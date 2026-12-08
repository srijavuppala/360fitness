/** Groups a newest-first list into one section per day, keeping its order. */
export function groupByDay<T extends { date: string }>(
  items: readonly T[],
): { date: string; items: T[] }[] {
  const groups: { date: string; items: T[] }[] = [];
  for (const item of items) {
    const last = groups[groups.length - 1];
    if (last?.date === item.date) last.items.push(item);
    else groups.push({ date: item.date, items: [item] });
  }
  return groups;
}

export type HistoryTab = "meals" | "workouts";

export const historyTabs: { key: HistoryTab; label: string }[] = [
  { key: "meals", label: "Meals" },
  { key: "workouts", label: "Workouts" },
];
