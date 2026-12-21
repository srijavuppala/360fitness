# Engineering foundation

How 360 Fitness is specified, built, tested and run. Start with
[ARCHITECTURE.md](../../ARCHITECTURE.md) for where code goes.

| Page | What it covers |
| --- | --- |
| [requirements.md](requirements.md) | User story, acceptance criteria, functional and non-functional requirements, definition of done |
| [data-model.md](data-model.md) | Every table, what is encrypted, and how goals and calorie targets are worked out |
| [testing.md](testing.md) | Unit and integration tests, coverage gates, what CI runs |
| [running.md](running.md) | Build and verify with and without Docker, creating the database, troubleshooting |

The API's endpoints are listed in [apps/api/README.md](../../apps/api/README.md#endpoints).

## Choices that differ from a generic web-app template

| Template choice | 360 Fitness | Why |
| --- | --- | --- |
| React web frontend | Expo + React Native (iPhone, Android, web) | One codebase for both phones; the web export is the public demo |
| Microservices | One Express API, one router per area | One developer, hundreds of users; the router lines are where it would split later |
| MongoDB | SQLite (`node:sqlite`), schema in `apps/api/src/db.ts` | Every row belongs to one user, which is relational; no database server to run. Move to Postgres when the API runs on more than one machine |
| JWT | Random session tokens stored as hashes | Lets the server end a sign-in at once (auto sign-out, lockout) |
| AI call per request | Deterministic DRI formulas and a built-in food list | Health numbers must be repeatable and explainable |
| Jest + supertest | `node:test` + `tsx`, real HTTP against an in-memory database | No extra framework; tests hit the app that ships |
| Redis, nginx | None yet | Nothing needs a cache or queue at this size; HTTPS ends at the host's proxy |
| GDPR checklist | HIPAA-style safeguards (encryption, roles, audit log, auto sign-out, export, delete) | The app holds health data. Safeguards are not HIPAA compliance, which also needs vendor agreements, a risk analysis and policies |
