# HomeLedger tenant mobile app

The tenant app for Android and iOS, built with Expo (React Native + TypeScript). It talks to the same API as the tenant web app ([rental-management-server](https://github.com/nagarjun-avala/rental-management-server)). An owner app will follow as `rental-management-owner-mobile`.

## Stack

- Expo SDK 58, Expo Router (screens in `src/app/`)
- NativeWind 4 (Tailwind) with the Midnight colours in `src/global.css` and `tailwind.config.js`; Plus Jakarta Sans
- TanStack Query for API data, Zod (shared contracts), Zustand for session state
- Expo SecureStore for the refresh token
- EAS Build / Submit / Update (`eas.json`)

## Run it

```bash
npx -y npm@11 install
cp .env.example .env      # set EXPO_PUBLIC_API_URL (Android emulator: http://10.0.2.2:4000)
npm start                 # scan the QR code with Expo Go, or press a / i
```

Which API URL to use in `.env`:

- Web preview in the browser (`w`): `http://localhost:4000` (the server allows `localhost:8081` in development).
- Android emulator: `http://10.0.2.2:4000`.
- Real phone with Expo Go: your computer's LAN address, e.g. `http://192.168.1.20:4000`, with the phone on the same Wi-Fi. `localhost` on a phone is the phone itself.

Restart `npm start` after changing `.env`.

Checks: `npm run lint`, `npm run typecheck`, `npm run export:android` (bundles the JS like a device build).

## Build an installable Android APK (EAS)

The `preview` profile in `eas.json` builds an APK you can install straight on a phone (no Play Store). The build runs in Expo's cloud, so you only need Node and a free Expo account.

```bash
npm i -g eas-cli
eas login
eas init                  # first time only: links the app to your Expo account and writes its projectId into app.json
eas env:create --environment preview --name EXPO_PUBLIC_API_URL --value https://YOUR-API-HOST --visibility plaintext   # first time only
eas build -p android --profile preview
```

`eas init` ties `app.json` to whichever Expo account you are signed in to. Don't commit that change while you use a testing account; once the real account is set up, run `eas init` there and commit it then. To switch accounts, remove `extra.eas.projectId` (and `owner`, if added) from `app.json`, `eas logout`, `eas login` with the other account and run `eas init` again.

When the build finishes (usually 10 to 20 minutes on the free plan), EAS prints a link and a QR code. Open it on the phone, download the APK and allow "install unknown apps" when Android asks.

The API URL is baked into the app when it is built, so a local `.env` file is not used here (it is git-ignored and never uploaded). Set it once as an EAS environment variable as above; change it later with `eas env:update` (or on expo.dev, project, Environment variables) and build again. `EXPO_PUBLIC_WEB_URL` (https://rental-management-app1.vercel.app) is set in the profile itself. Use an `https://` API URL: release builds block plain `http://`, so a LAN address like `http://192.168.1.20:4000` only works in Expo Go.

## APK on GitHub Releases (automatic)

`.github/workflows/android-apk.yml` builds the APK on GitHub's runner (no Expo account) after a pull request is merged into `main` and CI passes on it. The APK lands on the repo's **Releases** page under "HomeLedger Tenant Android APK":

- the newest build is always `homeledger-tenant.apk`
- the one it replaces is renamed `homeledger-tenant-v<version>.apk` (the version it was built with, from `app.json`), then `-v<version>-2.apk`, `-3`, ...
- nothing is deleted; each file's label shows its version, build number and commit

Set `EXPO_PUBLIC_API_URL` (https, no `/api`) under Settings > Secrets and variables > Actions, as a variable or a secret. `EXPO_PUBLIC_WEB_URL` is optional. The APK is signed with the Expo template's debug key unless you add `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` and `ANDROID_KEY_PASSWORD`. Android won't install an APK over one signed with a different key (for example an EAS build), so uninstall the old app first when switching. The naming is tested with `node --test ".github/scripts/*.test.mjs"`.

## How sign-in works

The app sends `X-HomeLedger-App: tenant` and `X-HomeLedger-Client: native`. The server then returns the refresh token in the JSON body instead of a cookie (server PR "native app sessions"). The refresh token is kept in SecureStore, the access token only in memory. On launch the app swaps the stored refresh token for a new pair; a 401 signs out, a network error keeps the token for next time.

## Contracts

`src/contracts/` is copied from the server's `contracts/` with a GENERATED header. Never edit it here: change the server first, then copy the files over again.

## Branches

`feature/*`, `fix/*`, `chore/*` into `develop` (staging), then a release PR from `develop` into `main`.
