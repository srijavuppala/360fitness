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
src/app/            screens (every file is a route)
  (tabs)/           Today, Diary, Meals, Train, More
  add-food.tsx      meal log with optional macros
  goals.tsx         goals set with your doctor
  log-workout.tsx   quick session
  create-workout.tsx  4-step workout builder
  workout/[id].tsx  workout details with the body map
src/components/     shared UI (cards, ring, bars, body figure)
src/lib/            API client, session, dates, nutrition and workout helpers
tests/              unit tests for the helpers and API client
```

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
