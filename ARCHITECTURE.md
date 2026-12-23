# Architecture

360 Fitness is two apps in one repo: `apps/mobile` (Expo + React Native,
for iPhone, Android and the web) and `apps/api` (Node + Express + SQLite).
This page says where code goes and the few rules that keep it tidy.

## The app (`apps/mobile/src`)

```
app/                 routes only: one-line files that point at a screen
  _layout.tsx        root stack (which screens are modals, etc.)
  (tabs)/            Today, Diary, Meals, Train, More
api/                 the data layer
  contract.ts        every call the app makes, as one typed `Api`
  client.ts          `api`: the server, or the on-device demo in demo mode
  server.ts          the contract over HTTP
  demoApi.ts         the contract answered in this browser (public demo only)
  http.ts            small fetch wrapper and `ApiError`
  pagination.ts      `Page<T>` and paging helpers
  types.ts           the shapes the server sends
features/
  auth/              sign-in, session, idle sign-out, token storage
  account/           More tab, delete account, the app header
  today/             Today tab and its cards
  diary/             Diary tab, History (paged)
  nutrition/         Meals tab, Add food, Goals, food search and targets
  health/            health conditions: the form, the rules, goal flags
  workouts/          Train tab, workout detail, guided session, builders
shared/
  ui/                components (Button, Card, Field…), theme, DateSwitcher
  hooks/             useLoader (one load), usePagedList (load more)
  lib/               dates
```

Inside a feature, the same three folders repeat when needed:
`screens/` (one default-exported screen each), `components/` (pieces used by
that feature's screens), and `logic/` (pure functions, no React, unit tested).

### Rules

1. **Routes stay thin.** A file in `app/` only re-exports a screen, so the
   URL map and the code layout can change separately.
2. **Screens get data only through `api`** from `api/client.ts`. Nothing else
   calls `fetch`. Because the server and the demo both implement the same
   `Api` contract, a screen can't tell them apart, and TypeScript fails the
   build if either one drifts.
3. **Logic is pure.** Anything that can be a plain function (nutrition maths,
   food search, guided steps, date handling) lives in `logic/` or
   `shared/lib/` and has tests in `apps/mobile/tests`.
4. **Dependencies point one way:** `features/` may use `shared/` and `api/`,
   and features may use each other's components and logic (Diary shows
   `MealRow` from nutrition; Goals uses the health rules). `shared/` and
   `api/` never import from `features/`, so the data shapes live in
   `api/types.ts`. The one exception is `api/demoApi.ts`, which stands in
   for the server and so reuses the same goal, health-answer and Google
   sign-in checks the server would run.
5. **Names:** screens end in `Screen`, hooks start with `use`, files are
   named after their main export, folders are lower case.

### State

- Server data is loaded per screen with `useLoader` (one request, reloads
  when the screen comes back into view or its key, like the day, changes) or
  `usePagedList` (a page at a time with "Show more").
- The signed-in person lives in `SessionProvider` (`features/auth/session.tsx`).
- Everything else is local `useState` in the screen. There is no global
  store; nothing has needed one yet.

## The API (`apps/api/src`)

```
server.ts          starts the server
app.ts             middleware, mounts every router, error handling
context.ts         shared wiring: db, auth middleware, audit, encryption
routes/            one router per area: auth, account, goals, health,
                   meals, workouts, workoutLogs, clinician, admin
queries.ts         reads shared by several routes (goals, summary)
mappers.ts         database rows to JSON, decrypting health fields
validation.ts      zod schemas for every body and query
pagination.ts      cursor paging helpers
security/          sign-in, encryption, roles, audit log, lockout
db.ts              SQLite schema and migrations
```

## Health conditions

A person can share health conditions (More → Health conditions, or from
Your goal). The list and rules come from the main branch:

- Answers are optional. "None of the above" and "Prefer not to disclose"
  can't be picked with anything else; a short note goes only with "Other".
- On the server they're sealed like other health data, readable only by
  their owner (no clinician or admin route), in the data export, and
  deleted with the account. In the demo they stay in the browser.
- `features/health/logic` maps each condition to the nutrients it may
  affect. Kidney marks protein as one for the care team: it is shown with a
  "*" and the goal keeps weight steady. Diabetes marks carbs "*". The
  others add a notice only. Rules are combined by taking the stricter one,
  never by averaging, and they hold no numbers.
- A goal typed from a doctor's numbers is never changed or flagged. A goal
  worked out from a plan is worked out again when the answers change.

## Pagination

Any list that can grow without limit is paged, on both sides, the same way:

- The answer is `{ items, nextCursor }`. `nextCursor` is `null` on the last
  page. Ask for the next page with `?cursor=<nextCursor>`; `limit` is 1 to
  100, default 20.
- Paging is by cursor, not page number: the cursor is the sort key of the
  last row shown (for example date, time added and id). A meal logged while
  someone scrolls lands above the cursor, so nothing repeats or goes missing.
- Paged today: meal history, workout history, saved workouts, a clinician's
  patient list, and both audit trails. Lists that are already small by
  design stay plain arrays: one day's meals, recent foods (8), and date
  ranges, which are capped at 92 days.
- In the app, the demo pages the same way with `paginate()`, and food search
  shows 12 results at a time with "Show more".

## Engineering docs

Requirements, data model, testing and how to run it (with or without
Docker) are in [docs/engineering](docs/engineering/README.md).

## Checks

```bash
cd apps/api && npm run check      # types, formatting, tests with coverage
cd apps/mobile && npm run check   # types, lint, tests with coverage
cd apps/mobile && npm run format:check
docker compose up --build -d      # the API in Docker; see docs/engineering/running.md
```
