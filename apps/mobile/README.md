# 360 Fitness app

Expo + React Native + TypeScript, with Expo Router. One codebase for iPhone,
Android and the web. See the [root README](../../README.md) for what the MVP does
and how to start the backend.

## Run

```bash
npm install
npm start      # scan the QR code with Expo Go, phone on the same Wi-Fi
npm run web    # or open it in a browser
```

The app talks to the backend at, in order:

1. `EXPO_PUBLIC_API_URL` from `.env` (see `.env.example`), if set
2. port 4000 on the computer running `npm start` (taken from Expo's own address)
3. port 4000 on the page's host, on the web
4. `http://localhost:4000`

Release builds need an `https://` backend.

## Layout

```
src/app/        routes only: one-line files that point at a screen
src/features/   one folder per area (auth, today, diary, nutrition,
                workouts, account), each with screens, components and logic
src/api/        the typed data layer: server client, demo, paging
src/shared/     UI kit, theme, hooks and date helpers used everywhere
tests/          unit tests for the logic, paging and API client
```

[ARCHITECTURE.md](../../ARCHITECTURE.md) explains the rules behind it.

## Checks

```bash
npm run check                    # type-check, lint, tests
npm run format:check             # Prettier
npx expo export --platform all   # bundles for iOS, Android and web
```

## Builds

`eas.json` has `development`, `preview` (Android APK) and `production` profiles.
The bundle identifiers (`com.fitness360.demo`) are placeholders to replace
before a store release, and the app has no icon or splash image yet.
