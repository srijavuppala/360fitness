# 360 Fitness API

Node + Express 5 + SQLite (Node's built-in `node:sqlite`), validated with zod.
Small on purpose: it stores each person's goals, meals and workouts under their
own account.

## Run

```bash
npm install
npm run seed    # creates the database with a demo account and a sample week
npm run dev     # restarts on change
npm start       # without the watcher
```

Or in Docker, from the repo root: `docker compose up --build -d`, then
`docker compose exec api npm run seed`. Full steps, checks and
troubleshooting: [docs/engineering/running.md](../../docs/engineering/running.md).

## Test

```bash
npm test                  # unit and integration
npm run test:unit         # test/unit: encryption, keys, passwords, input rules
npm run test:integration  # test/integration: the real app over HTTP
npm run test:coverage     # fails under 95% lines, 85% branches, 90% functions
npm run check             # types, formatting, tests with coverage
```

See [docs/engineering/testing.md](../../docs/engineering/testing.md).

Settings, all optional (see `.env.example`):

| Variable               | Default                            | What it does                                            |
| ---------------------- | ---------------------------------- | ------------------------------------------------------- |
| `PORT`                 | `4000`                             | Port to listen on                                       |
| `HOST`                 | `0.0.0.0`                          | Interface; the default lets phones on Wi-Fi in          |
| `DATABASE_FILE`        | `./data/360fitness.db`             | SQLite file                                             |
| `CORS_ORIGINS`         | empty (any origin)                 | Comma-separated web origins allowed to call it          |
| `DATA_ENCRYPTION_KEY`  | dev: key file next to the database | Seals personal and health text; required in production  |
| `SESSION_IDLE_MINUTES` | `15`                               | Auto sign-out after this many quiet minutes             |
| `SESSION_MAX_HOURS`    | `12`                               | Longest a sign-in lasts                                 |
| `REQUIRE_HTTPS`        | on in production                   | Refuse plain http                                       |
| `TRUST_PROXY`          | `loopback`                         | Proxy allowed to report the visitor's address and https |

Give an account a role from the server (there is no API for it on purpose):

```bash
npm run set-role -- doctor@clinic.example clinician
```

## Endpoints

All but `/`, `/health`, `/auth/register` and `/auth/login` need
`Authorization: Bearer <token>`. Every query is scoped to that account.

| Method and path                                                         | Purpose                                    |
| ----------------------------------------------------------------------- | ------------------------------------------ |
| `GET /health`                                                           | Health and database check (503 if down)    |
| `GET /`                                                                 | Name and version                           |
| `POST /auth/register`, `POST /auth/login`                               | Returns `{ token, user }`                  |
| `POST /auth/logout`                                                     | Ends this sign-in                          |
| `GET /me`, `PATCH /me`, `DELETE /me`                                    | Profile; delete needs the password         |
| `GET /goals`, `PUT /goals`                                              | Daily targets and workouts a week          |
| `GET /meals?date=`, `GET /meals/recent`, `GET /meals/history`           | A day's meals; recent foods; all (paged)   |
| `POST /meals`, `PATCH/DELETE /meals/:id`                                | Log, edit, remove                          |
| `GET/POST /workouts`, `GET/PUT/DELETE /workouts/:id`                    | Saved workouts (list is paged)             |
| `GET /workout-logs?from=&to=`, `POST`, `PATCH/DELETE /workout-logs/:id` | Planned and done sessions (92 days max)    |
| `GET /workout-logs/history?status=`                                     | Past sessions, newest first (paged)        |
| `GET /summary?date=`                                                    | The day's totals and the week's progress   |
| `GET /me/export`                                                        | Everything stored about you, as a file     |
| `GET /me/audit`                                                         | Who opened or changed your record (paged)  |
| `GET/POST /me/care-team`, `DELETE /me/care-team/:id`                    | Share with a clinician, or stop sharing    |
| `GET /patients`, `GET /patients/:id/summary`, `GET /patients/:id/meals` | Clinicians: patients who shared, read-only |
| `GET /admin/audit?userId=`                                              | Admins: the audit log, no health data      |

Lists marked paged return `{ items, nextCursor }`. Pass `limit` (1 to 100,
default 20) and, for the next page, `cursor=<nextCursor>`. See
[ARCHITECTURE.md](../../ARCHITECTURE.md#pagination).

## Security notes

Built-in safeguards (each one has tests in `test/safeguards.test.ts`):

- **Encryption at rest.** Names, emails, food names, goal notes, the plan
  behind a goal (age, height, weight), workouts and session titles are sealed
  with AES-256-GCM before they are stored. Emails are found by a keyed hash.
  Calorie and gram numbers stay readable so totals work; disk encryption on
  the host covers them. The server refuses to start with the wrong key.
- **Access control.** Roles are patient (default), clinician and admin.
  Clinicians can only read patients who shared with them, and lose access the
  moment the patient stops sharing. Admins read the audit log only.
- **Audit log.** Every signed-in request, sign-in, failed sign-in, lockout and
  sign-out is recorded with who, whose record, which route, which item and the
  result. No health data goes in it. It can't be edited or deleted, and it is
  kept when an account is deleted.
- **Auto sign-out.** After 15 quiet minutes, and 12 hours at most.
- **Lockout.** 5 wrong passwords lock the account for 15 minutes. Sign-up and
  sign-in are also rate limited per address.
- Passwords are hashed with scrypt; sign-in tokens are stored only as hashes.
- HTTPS is required in production, and the database file is readable by its
  owner only. Deleting an account deletes all its health data.

**This is not HIPAA compliance on its own.** Before real patient data, it
still needs: hosting under a signed business associate agreement (BAA) with
encrypted disks and backups, a key manager with key rotation, a written risk
analysis, policies and staff training, a breach notification plan, BAAs with
every vendor that touches the data, and a review by a privacy or compliance
expert.

## Checks

```bash
npm run check   # type-check and tests (node:test against a real server on a random port)
```
