/** Calendar-day helpers. A "day" is the person's local date as YYYY-MM-DD. */

const pad = (n: number) => String(n).padStart(2, "0");

export function toDay(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function today(): string {
  return toDay(new Date());
}

/** Parses YYYY-MM-DD as a local date at noon (safe across DST changes). */
export function fromDay(day: string): Date {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d, 12);
}

export function addDays(day: string, n: number): string {
  const d = fromDay(day);
  d.setDate(d.getDate() + n);
  return toDay(d);
}

/** The Monday-to-Sunday week that contains the given day. */
export function weekDays(day: string): string[] {
  const offset = (fromDay(day).getDay() + 6) % 7;
  const monday = addDays(day, -offset);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function shortDate(day: string): string {
  const d = fromDay(day);
  return `${MONTHS[d.getMonth()]} ${d.getDate()}`;
}

export function weekdayShort(day: string): string {
  return WEEKDAYS[fromDay(day).getDay()];
}

/** "Today, Dec 7", "Yesterday, Dec 6", "Tomorrow, Dec 8" or "Wed, Dec 9". */
export function dayLabel(day: string, now: string = today()): string {
  const name =
    day === now
      ? "Today"
      : day === addDays(now, -1)
        ? "Yesterday"
        : day === addDays(now, 1)
          ? "Tomorrow"
          : weekdayShort(day);
  return `${name}, ${shortDate(day)}`;
}

/** "Dec 7 – Dec 13, 2026" for the week that contains the day. */
export function weekLabel(day: string): string {
  const days = weekDays(day);
  return `${shortDate(days[0])} – ${shortDate(days[6])}, ${fromDay(days[6]).getFullYear()}`;
}
