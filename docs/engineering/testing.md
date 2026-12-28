# Testing

Both apps use Node's built-in test runner (`node:test`) through `tsx`, so
TypeScript runs as-is with no extra framework.

## Layers

| Layer | Where | What it proves |
| --- | --- | --- |
| Unit, API | `apps/api/test/unit` | Encryption, keys, passwords and input rules work alone |
| Integration, API | `apps/api/test/integration` | The real Express app over HTTP, on a fresh in-memory database: accounts, goals, meals, workouts, health answers, paging, safeguards, health check, seeding |
| Unit, app | `apps/mobile/tests` | Pure logic: calorie targets, foods, health rules, dates, guided workouts, demo API |
| Build, app | CI: `expo export --platform all` | iPhone, Android and web bundles build |
| Container | CI: `docker` job | The image builds, becomes healthy, seeds a database and signs in |

`apps/api/test/support/server.ts` starts the API on a free port with an
in-memory database for any new integration test.

## Key test cases

- Sign-up, sign-in, sign-out; wrong passwords; tokens and passwords stored
  only as hashes.
- One person never sees or changes another's meals, workouts or answers.
- Goals refuse calories outside 800 to 6,000 and odd plans.
- Health answers: exclusive choices, notes only with "Other", errors that
  never repeat the answers, owner-only reads.
- Paging: no repeats or gaps when a meal is added between pages.
- Safeguards: data unreadable in the database file, wrong key refused,
  auto sign-out, lockout, clinician consent, append-only audit log, export.
- Health check answers 503 when the database is gone.
- Seeding creates a sealed sample week once and adds nothing the second time.

## Coverage gates

`npm run test:coverage` fails below these:

| Package | Lines | Branches | Functions | Today |
| --- | --- | --- | --- | --- |
| API (`src/`) | 95% | 85% | 90% | 100% / 91.7% / 98.3% |
| App (`src/`, logic that tests import) | 90% | 85% | 80% | 95.9% / 92.3% / 84.9% |

Screens aren't covered by tests yet. The next step there is a few
React Native Testing Library tests for Sign in, Add food and Goals.

## Commands

```bash
cd apps/api
npm test                  # everything
npm run test:unit
npm run test:integration
npm run test:watch
npm run test:coverage
npm run check             # types, formatting, tests with coverage gates

cd apps/mobile
npm test
npm run test:coverage
npm run check             # types, lint, tests with coverage gates
```
