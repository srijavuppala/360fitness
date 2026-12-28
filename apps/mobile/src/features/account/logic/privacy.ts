/** Small helpers for the privacy screen, kept apart so they can be tested. */

/** The name of the data file, e.g. "360fitness-my-data-2026-12-22.json". */
export function fileNameFor(date: Date): string {
  return `360fitness-my-data-${date.toISOString().slice(0, 10)}.json`;
}

const known: Record<string, string> = {
  "account created": "Account created",
  "sign-in": "Signed in",
  "GET /me/export": "Your data was downloaded",
  "GET /me/health": "Health answers opened",
  "PUT /me/health": "Health answers saved",
  "DELETE /me/health": "Health answers removed",
  "GET /goals": "Goals opened",
  "PUT /goals": "Goals changed",
  "GET /me/audit": "This list was opened",
  "PATCH /me": "Name changed",
};

/** Turns an audit-log action such as "GET /me/health" into a plain line. */
export function readableAction(action: string): string {
  if (known[action]) return known[action];
  if (action.startsWith("signed out")) return "Signed out";
  const [method, path = ""] = action.split(" ");
  const what = path.includes("meal")
    ? "Meals"
    : path.includes("workout")
      ? "Workouts"
      : path.includes("summary")
        ? "Daily summary"
        : "Your record";
  return `${what} ${method === "GET" ? "opened" : "changed"}`;
}
