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

## How sign-in works

The app sends `X-HomeLedger-App: tenant` and `X-HomeLedger-Client: native`. The server then returns the refresh token in the JSON body instead of a cookie (server PR "native app sessions"). The refresh token is kept in SecureStore, the access token only in memory. On launch the app swaps the stored refresh token for a new pair; a 401 signs out, a network error keeps the token for next time.

## Contracts

`src/contracts/` is copied from the server's `contracts/` with a GENERATED header. Never edit it here: change the server first, then copy the files over again.

## Branches

`feature/*`, `fix/*`, `chore/*` into `develop` (staging), then a release PR from `develop` into `main`.
