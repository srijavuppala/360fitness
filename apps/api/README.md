# 360 Fitness API

Node + Express 5 + SQLite (Node's built-in `node:sqlite`), validated with zod.
Small on purpose: it stores each person's goals, meals and workouts under their
own account.

## Run

```bash
npm install
npm run dev     # restarts on change
npm start       # without the watcher
```

Settings, all optional (see `.env.example`):

| Variable        | Default                | What it does                                   |
| --------------- | ---------------------- | ---------------------------------------------- |
| `PORT`          | `4000`                 | Port to listen on                              |
| `HOST`          | `0.0.0.0`              | Interface; the default lets phones on Wi-Fi in |
| `DATABASE_FILE` | `./data/360fitness.db` | SQLite file                                    |
| `CORS_ORIGINS`  | empty (any origin)     | Comma-separated web origins allowed to call it |

## Endpoints

All but `/health`, `/auth/register` and `/auth/login` need
`Authorization: Bearer <token>`. Every query is scoped to that account.

| Method and path                                                         | Purpose                                   |
| ----------------------------------------------------------------------- | ----------------------------------------- |
| `GET /health`                                                           | Liveness check                            |
| `POST /auth/register`, `POST /auth/login`                               | Returns `{ token, user }`                 |
| `POST /auth/logout`                                                     | Ends this sign-in                         |
| `GET /me`, `PATCH /me`, `DELETE /me`                                    | Profile; delete needs the password        |
| `GET /goals`, `PUT /goals`                                              | Daily targets and workouts a week         |
| `GET /meals?date=`, `GET /meals/recent`                                 | A day's meals; recent foods for quick add |
| `POST /meals`, `PATCH/DELETE /meals/:id`                                | Log, edit, remove                         |
| `GET/POST /workouts`, `PUT/DELETE /workouts/:id`                        | Saved workouts                            |
| `GET /workout-logs?from=&to=`, `POST`, `PATCH/DELETE /workout-logs/:id` | Planned and done sessions                 |
| `GET /summary?date=`                                                    | The day's totals and the week's progress  |

## Security notes

- Passwords are hashed with scrypt. Sign-in tokens are random, stored only as
  SHA-256 hashes, and expire after 30 days.
- Sign-up and sign-in are rate limited (20 tries per 15 minutes per address).
- Deleting an account deletes all its rows.
- Not HIPAA-ready: no encryption at rest, audit log or backups yet. Put it behind
  HTTPS before any real use.

## Checks

```bash
npm run check   # type-check and tests (node:test against a real server on a random port)
```
