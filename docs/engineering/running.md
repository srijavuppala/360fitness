# Build, run and verify

You need Node 22.13 or newer (the API uses Node's built-in SQLite) and, for
the container route, Docker with Compose.

## Without Docker

```bash
# 1. API
cd apps/api
npm ci
cp .env.example .env          # optional; defaults work for development
npm run seed                  # creates data/360fitness.db with a demo account
npm run dev                   # http://localhost:4000, restarts on change

# 2. App, in a second terminal
cd apps/mobile
npm ci
npx expo start                # press i, a or w; Expo Go on a phone on the same Wi-Fi
```

The app finds the API on port 4000 of the computer Expo runs on. Sign in as
`demo@example.com` with `demo-password-360` (change with `SEED_EMAIL` and
`SEED_PASSWORD` before seeding).

### Check it works

```bash
curl http://localhost:4000/health
# {"ok":true,"status":"healthy","database":"ok","version":"0.1.0","timestamp":"..."}

curl http://localhost:4000/
# {"name":"360 Fitness API","version":"0.1.0","health":"/health"}

curl http://localhost:4000/nonexistent
# {"error":"Not found."}

curl -X POST http://localhost:4000/auth/login \
  -H 'content-type: application/json' \
  -d '{"email":"demo@example.com","password":"demo-password-360"}'
# {"token":"...","user":{...}}
```

Then in the app: sign in, open Today (calories left from the sample goal),
add a food from Meals, and tick off the planned workout in Train.

## With Docker

```bash
cp docker/.env.example .env        # optional
docker compose up --build -d       # builds apps/api/Dockerfile, starts the API
docker compose ps                  # STATUS shows (healthy) after ~10 s
docker compose exec api npm run seed
curl http://localhost:4000/health
docker compose logs -f api
docker compose down                # stop; the database stays in the api-data volume
docker compose down -v             # stop and delete the database
```

The image runs as the unprivileged `node` user, keeps the database on the
`/data` volume, and checks `/health` every 30 seconds.

Compose starts in development mode, which makes its own encryption key next
to the database inside the volume. For a production-like run set, in `.env`:
`NODE_ENV=production`, `DATA_ENCRYPTION_KEY` (from `openssl rand -base64 32`),
`CORS_ORIGINS`, and put HTTPS in front (or `REQUIRE_HTTPS=false` for a local
test only). Seeding is refused in production.

## Troubleshooting

| What you see | Cause | Fix |
| --- | --- | --- |
| `SQLite is an experimental feature` warning | Node's built-in SQLite | Harmless; the npm scripts hide it |
| `node:sqlite` not found | Node older than 22.13 | `node -v`, then install Node 22 LTS |
| `EADDRINUSE :::4000` | Something else uses port 4000 | `lsof -i :4000`, stop it, or `PORT=4001 npm run dev` (and `API_PORT=4001` for Docker) |
| "DATA_ENCRYPTION_KEY does not match this database" | `DATA_ENCRYPTION_KEY` differs from the one the database was made with | Use the original key; a database can't be read without it |
| `CORS_ORIGINS is required in production` | Production mode with no allowed web addresses | Set `CORS_ORIGINS` |
| `{"error":"Please use https."}` | Production mode over plain http | Put HTTPS in front, or `REQUIRE_HTTPS=false` for a local test |
| Phone can't reach the API | Different Wi-Fi, or a firewall on port 4000 | Same network; allow port 4000; or set `EXPO_PUBLIC_API_URL` |
| `docker compose ps` shows `unhealthy` | The database volume can't be read | `docker compose logs api`; `docker compose down -v` to start fresh (deletes data) |
| Docker pull fails with 429 | Docker Hub rate limit | `docker build --build-arg NODE_IMAGE=public.ecr.aws/docker/library/node:22-bookworm-slim apps/api` |
| Sign-in locked | 5 wrong passwords | Wait 15 minutes |
