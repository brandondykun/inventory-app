# Base App

An opinionated **Expo / React Native** starter template. It ships with
authentication, protected routing, theming, data-fetching, and a set of reusable
UI components already wired together — so a new app can skip the tedious
plumbing and start with features on day one.

Clone it, point it at your backend, rename the app, and build.

## What's included

- **Authentication** — email/password login & register with JWT access/refresh
  tokens. Tokens are persisted in the device keychain (`expo-secure-store`), a
  refresh token restores the session on cold start, and an axios interceptor
  transparently refreshes expired access tokens (and forces sign-out when a
  refresh ultimately fails). Built against a Django REST Framework backend
  (`/api/auth/*` endpoints).
- **Protected routing** — Expo Router file-based routing split into `(auth)`
  (login/register) and `(protected)` route groups. Unauthenticated users are
  kept out of protected screens; the protected area uses SDK 56 **native tabs**
  (real `UITabBar` / `BottomNavigationView`) with three starter tabs.
- **Theming** — design tokens as the single source of truth
  (`src/theme/theme-tokens.ts`), light/dark support, semantic Tailwind classes
  via NativeWind, a `useThemeColors()` hook, and a `ThemeToggle`. App icon and
  splash colors are sourced from the same tokens.
- **Reusable UI** — `Button`, `Text`, `TextInput`, `Card`, `Switch`, `Checkbox`,
  `BottomSheet`, and `Toast` components in `src/components/ui`.
- **Data fetching** — TanStack React Query with a shared `queryClient`, a
  configured axios client, and a structured API-error layer.
- **Forms** — React Hook Form + Zod (via `@hookform/resolvers`) with schema as
  the source of truth, demonstrated in the login/register forms.
- **Local state** — Zustand stores (with `persist` + storage) for shared client
  state, e.g. the theme store.
- **Web as a first-class target** — cross-platform styling and components that
  render in the browser (`react-native-web`, static web output).
- **Tooling** — TypeScript, ESLint (`eslint-config-expo` + TanStack Query
  plugin), Prettier with the Tailwind plugin, typed routes, the React Compiler,
  and EAS build profiles.

## Versions

| Package         | Version |
| --------------- | ------- |
| Expo SDK        | ~56.0   |
| React Native    | 0.85.3  |
| React           | 19.2.3  |
| Expo Router     | ~56.2   |
| TypeScript      | ~6.0    |
| NativeWind      | ^4.2    |
| Tailwind CSS    | ^3.4    |
| TanStack Query  | ^5.101  |
| React Hook Form | ^7.80   |
| Zod             | ^4.4    |
| Zustand         | ^5.0    |

> Targeting Expo SDK 56. Read the exact versioned docs at
> <https://docs.expo.dev/versions/v56.0.0/> before writing code — APIs have
> changed in this SDK.

## Project structure

```
src/
├─ app/                 # Expo Router routes/screens
│  ├─ (auth)/           #   login, register
│  └─ (protected)/      #   native tabs (tab1, tab2, tab3) — signed-in area
├─ features/            # feature modules (e.g. auth: api, mutations, context, screens)
├─ components/          # shared UI (components/ui/*) + ThemeToggle
├─ api/                 # axios client
├─ lib/                 # query client, api-error, secure storage
├─ hooks/               # reusable hooks (useThemeColors, useNavigationTheme, …)
├─ stores/              # Zustand stores
├─ config/              # env / app configuration
└─ theme/               # design tokens
```

## Getting started

### Prerequisites

- Node.js (LTS) and npm
- A running backend exposing the expected `/api/auth/*` endpoints. This template
  is built against a companion **Django REST Framework base API** that ships the
  matching auth endpoints and token contract — see
  [Backend](#backend) below.
- For native builds: Xcode (iOS) and/or Android Studio. This template uses
  native modules and a dev client, so **Expo Go is not supported** — use a
  development build.

### Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Configure the environment. Copy the example and fill in your values:

   ```bash
   cp .env.example .env
   ```

   At minimum set `EXPO_PUBLIC_API_URL` (per platform):

   - iOS simulator: `http://localhost:8000`
   - Android emulator: `http://10.0.2.2:8000`
   - Physical device: `http://<your-computer-LAN-IP>:8000`

   The same file also drives app identity (name, bundle IDs, EAS project) — see
   [Configuration](#configuration).

3. Start the dev server:

   ```bash
   npm run start      # or: npm run ios | npm run android | npm run web
   ```

### Scripts

| Command                | Description                       |
| ---------------------- | --------------------------------- |
| `npm run start`        | Start the Expo dev server         |
| `npm run ios`          | Run on the iOS simulator          |
| `npm run android`      | Run on an Android emulator/device |
| `npm run web`          | Run in the browser                |
| `npm run lint`         | Lint with ESLint                  |
| `npm run format`       | Format with Prettier              |
| `npm run format:check` | Check formatting (CI-friendly)    |

## Configuration

All environment-specific values live in `.env` (gitignored; copy it from
`.env.example`). App identity is read from these variables at build time by
`app.config.ts`, so you can rebrand the app **without editing any source** —
just change `.env`. Each variable has a sensible fallback, so the app still runs
before you customize anything.

| Variable                | Used for                                                                           | Example                 |
| ----------------------- | ---------------------------------------------------------------------------------- | ----------------------- |
| `EXPO_PUBLIC_API_URL`   | Base URL of the backend (inlined into the app at build time)                       | `http://localhost:8000` |
| `APP_NAME`              | Display name (`expo.name`)                                                         | `Base App`              |
| `APP_SLUG`              | Expo project slug (`expo.slug`)                                                    | `base-app`              |
| `APP_SCHEME`            | Deep-link URL scheme — lowercase, no spaces (`expo.scheme`)                        | `baseapp`               |
| `IOS_BUNDLE_IDENTIFIER` | iOS reverse-DNS bundle identifier                                                  | `com.example.app`       |
| `ANDROID_PACKAGE`       | Android reverse-DNS application ID                                                 | `com.example.app`       |
| `EAS_PROJECT_ID`        | EAS project ID — run `eas init` to create one (required only for EAS build/update) | _(blank)_               |

> Only `EXPO_PUBLIC_API_URL` is shipped in the client bundle (the `EXPO_PUBLIC_`
> prefix opts it in). The rest are build-time-only config consumed by the Expo
> CLI and never bundled into the app.

## Backend

The auth flow expects a backend that implements the `/api/auth/*` endpoints and
the access/refresh token contract described above (including the
`X-Client-Type: mobile` header that switches between Bearer tokens on native and
HttpOnly cookies on web — see `src/config/env.ts`).

A companion **Django REST Framework base API** repo on GitHub provides exactly
this backend, pre-wired to match this template:
**(link coming soon)**.
Clone it alongside this app to get a working end-to-end stack, or adapt the
endpoints in `src/features/auth` to your own API.

## Making it your own

When starting a new app from this template:

1. Set app identity in `.env` — `APP_NAME`, `APP_SLUG`, `APP_SCHEME`,
   `IOS_BUNDLE_IDENTIFIER`, `ANDROID_PACKAGE`, and `EAS_PROJECT_ID` (run
   `eas init` for a new project). See [Configuration](#configuration). No need to
   edit `app.config.ts`.
2. Replace the icons and splash assets in `assets/images/`.
3. Adjust the brand colors in `src/theme/theme-tokens.ts`.
4. Point `EXPO_PUBLIC_API_URL` at your backend and align the auth endpoints in
   `src/features/auth` with your API.
5. Replace the placeholder tab screens in `src/app/(protected)` with your
   features.

## Building

EAS build profiles are defined in `eas.json` (`development`, `preview`,
`production`):

```bash
eas build --profile development --platform ios
```

See the [EAS Build docs](https://docs.expo.dev/build/introduction/) for details.

## Conventions & docs

Project-specific guidance for AI agents and contributors lives in `.ai/`
(rules and task-scoped skills for theming, web styling, data fetching, forms,
and local state), surfaced to Claude Code and Cursor. See `CLAUDE.md` /
`AGENTS.md`.
