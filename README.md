# Taxi Tracker

A private, installable web app for logging taxi fares and seeing earnings. It
replaced a Google Apps Script and spreadsheet, and its history was imported
into Firestore once with the script in `migration/`.

- **Today**: enter a fare on the keypad or with a quick-fare button, save it as
  cash or card, and edit or delete the day's entries. Fares logged after
  midnight can count towards the previous working day.
- **Stats**: weekly, monthly and yearly totals on a calendar, with the cash and
  card split for any period. Tap a past day's fare to edit or delete it.

Access is limited to an allowlist of Firebase Auth users in `firestore.rules`.

## Stack

React 19, TypeScript, Vite, Tailwind CSS 4 and `vite-plugin-pwa`, on Firebase
Auth, Firestore (with offline persistence) and Firebase Hosting. Tests use
Vitest and Testing Library.

## Layout

```
app/          the PWA
  src/app/        shell, error boundary, tab bar
  src/data/       Firestore subscriptions and context providers
  src/domain/     transaction and payment types
  src/features/   auth, trips (Today), stats, settings
  src/lib/        dates, currency, theme, sounds, Firebase setup
  src/ui/         shared components such as the keypad
docs/         icon sources
migration/    one-off CSV importer (Firebase Admin SDK)
firestore.rules
```

## Development

```
cd app
cp .env.example .env    # fill in the Firebase web config
npm ci
npm run dev
```

On Windows, `run.bat` does the same and opens the browser.

Checks:

```
npm test
npm run lint
npm run format:check
npm run build
```

## Deployment

GitHub Actions builds `app/` and deploys it to Firebase Hosting: every pull
request gets a preview channel, and every push to `main` goes live. The
Firebase web config comes from repository secrets. Deploy Firestore rules with
`firebase deploy --only firestore:rules`.
