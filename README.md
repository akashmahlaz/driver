# Muvx Driver (Expo)

The driver's phone app for Muvx TMS. Drivers sign in with the account their dispatcher invited (role **Driver**) and get:

- **Today**: one switch to share their location with dispatch, the stop to drive to now with Directions, Call site, and Check in / Check out buttons, and alerts for expired or expiring documents.
- **Trips**: current, upcoming and completed trips. Each trip shows every stop in order.
- **Documents**: what's on file and its review status. Upload a new document by taking a photo or picking a PDF.
- **Me**: profile, CDL and medical card expiry dates, paid pay stubs, sign out.

## How it talks to Muvx

- **Auth**: Better Auth with `@better-auth/expo`. The session cookie lives in the Keychain or Keystore (`expo-secure-store`). The server has the `expo()` plugin and trusts the `muvxdriver://` scheme. Drivers sign in with a 6-digit code emailed to them (no passwords). The code emails need the Resend domain verified.
- **First launch**: four onboarding slides, then sign in, then a one-time screen that explains and asks for location ("Always") and notifications. Drivers whose email isn't a Driver in any workspace see "No driver account" instead of the tabs.
- **Reminders**: local notifications 30 and 7 days before the CDL, medical card or an uploaded document expires (rebuilt on every app open).
- **Native controls**: the location switch is the platform's own (SwiftUI Toggle / Material 3 Switch via `@expo/ui`), the expiry date uses the native date picker, and a "No internet" bar shows when offline. The screen stays on while a running trip is open.
- **API**: `GET /api/mobile/me`, `GET /api/mobile/trips`, `POST /api/mobile/stops`, `GET|POST /api/mobile/documents`, `POST /api/mobile/documents/presign`, and `GET /api/mobile/pay` in the web app (`app/api/mobile/*`). Location uses the existing `/api/driver/location`. Every route checks that the caller is a Driver, and acts only on that driver's own records.
- **Location**: an OS background task (`expo-location` + `expo-task-manager`) sends a fix about every minute or 200 m. It keeps running when the app is in the background or the phone is locked. Android shows a "Sharing location" notification, and iOS asks for "Always" access.

## Run it

```bash
cp .env.example .env    # set EXPO_PUBLIC_API_URL to your Mac's LAN address
bun install
bunx expo run:ios       # or: bunx expo run:android (a development build: background location doesn't work in Expo Go)
```

Production builds go through EAS (`bunx eas-cli build`). Bundle id / package: `com.muvxtms.driver`.
