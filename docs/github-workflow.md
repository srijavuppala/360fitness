# GitHub workflow

## Branches and pull requests

1. Branch from `main` as `feature/<change>`, `fix/<change>` or `docs/<change>`.
2. Open a pull request into `main` and fill in the template (change, verification,
   data and deployment).
3. Merge only after CI passes and the owner has reviewed it.

## CI

`.github/workflows/ci.yml` runs on every push and pull request, with read-only
repository permissions and no secrets:

- **Mobile app:** `npm ci`, `npx expo export --platform all` (builds the iOS,
  Android and web bundles and generates route types), type-check, lint, unit
  tests and Prettier.
- **API:** `npm ci`, type-check and tests.

## Secrets

Never commit `.env` files, database files, service accounts or signing material.
Only `*.env.example` files are committed. The ignore files cover the usual cases,
but check `git status` before every commit.

## Before production

Pin action versions to reviewed commit SHAs, turn on secret scanning and
dependency alerts, protect `main` with the CI checks, and keep deployments in a
separate, approved step.
