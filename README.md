# 360 Fitness

A simple, goal-oriented app for logging meals and workouts. Doctors recommend it
to their patients, and patients are the main users: they set the goals they
agreed with their doctor, then log what they eat and how they move in a few taps.

This is the MVP. It follows the Lovable layout (Today, Diary, Meals, Train, More)
and runs on iPhone, Android and the web from one React Native codebase.

| Folder        | What it is                                                   |
| ------------- | ------------------------------------------------------------ |
| `apps/mobile` | The app: Expo + React Native + TypeScript, Expo Router       |
| `apps/api`    | The backend: Node + Express + SQLite, one account per person |
| `docs`        | Product research and team notes                              |

## What the MVP does

- **Accounts:** sign up, sign in, sign out and delete your account. Each person's
  data lives on the server under their own account, so people sharing a phone or
  a test build never see each other's logs.
- **Goals:** daily calories, protein, carbs and fat, workouts a week, and a note
  such as who set them. Defaults are 2,000 kcal and 3 workouts a week.
- **Today:** calories left on a ring, macro bars, this week's workouts, and the
  day's meals with a quick add.
- **Meal log:** name and calories, with protein, carbs and fat optional. Recent
  foods come back as one-tap chips. Use the microphone on your phone's keyboard
  to dictate a meal.
- **Diary:** the day's meals by type, its workouts, and a week chart against the
  calorie goal.
- **Train:** a week view, quick sessions (walk, run, yoga and so on), ready-made
  home and gym workouts with a body map of the muscles worked, and a 4-step
  "Create workout" flow.

Not in the MVP yet: meal prep, barcode scanning, food photos, reminders, an app
icon, and anything for doctors to see their patients' progress.

## Run it

You need Node 22.13 or later and npm. Start the backend first, then the app.

### 1. Backend

```bash
cd apps/api
cp .env.example .env   # optional, the defaults work
npm install
npm run dev
```

It listens on port 4000 on every network interface, and keeps its data in
`apps/api/data/360fitness.db`.

### 2. App on your phone with Expo Go

Put your phone and computer on the same Wi-Fi, then:

```bash
cd apps/mobile
npm install
npm start
```

Scan the QR code with the Camera app (iPhone) or Expo Go (Android). The app finds
the backend on your computer by itself, using the address Expo already uses.
If it can't, set `EXPO_PUBLIC_API_URL` in `apps/mobile/.env`, for example
`http://192.168.1.20:4000`, and restart `npm start`.

In a browser instead: `npm run web`.

### 3. A development build (optional)

Expo Go is enough for everything in the MVP. For an installable build:

```bash
cd apps/mobile
npx eas-cli@latest build --profile development --platform ios   # or android
# or, with Xcode or Android Studio installed:
npx expo run:ios                                                 # or run:android
```

Builds that go to testers or stores need the backend on an `https://` address,
set in `EXPO_PUBLIC_API_URL`. Android blocks plain `http://` in release builds.

## Checks

```bash
cd apps/api && npm run check      # type-check and API tests
cd apps/mobile && npm run check   # type-check, lint and unit tests
cd apps/mobile && npx expo export --platform all   # builds iOS, Android and web bundles
```

CI runs the same on every push and pull request (`.github/workflows/ci.yml`).

## Data and privacy

The backend stores, per account: name, email, a hashed password, sign-in
tokens (hashed), goals, meals, saved workouts and logged sessions. Deleting an
account deletes all of it. The phone keeps only the sign-in token, in the
device's secure storage.

This is not set up for HIPAA or other health-data rules yet. Before real
patients use it, it needs hosting with a signed BAA, encryption at rest, audit
logging, backups, and a privacy policy. Use test data until then.

## History

Earlier versions (a Flutter prototype, a Firebase backend, a companion website
and a larger React Native app) were removed in the MVP pull request. They are
still in the git history at commit `0dc3d22` if anything needs to come back.
