# Create-Organization Onboarding — Design

**Date:** 2026-07-05
**Status:** Approved (pending spec review)

## Problem

After a user logs in, the app currently drops them straight into the
`(protected)` tab shell. But every location and item in this app lives inside an
**organization**, and a brand-new user has none. We need a post-login gate: if
the signed-in user belongs to zero organizations, show a "Create your
organization" screen; once they have (or create) one, route them into the main
app.

## Scope

- **In scope:** the post-login onboarding gate for users with zero organizations,
  and the create-organization screen itself.
- **Out of scope:** creating additional organizations later (settings/menu entry),
  org switching / "active organization" selection, invites, and any change to the
  main app tabs. The screen is an onboarding gate only.

## Context (existing patterns)

- **Routing:** Expo Router (SDK 56), routes under `src/app/`. Navigation is
  **declarative** — `src/app/_layout.tsx`'s `RootNavigator` swaps
  `<Stack.Protected guard={…}>` groups based on `useAuth().status`. There is **no**
  imperative `router.replace`; gating is done by flipping a boolean.
- **Auth:** React Context (`src/features/auth/context/AuthContext.tsx`) exposing
  `useAuth()` → `{ status: "loading" | "signedIn" | "signedOut", user, login, … }`.
  The splash is held until `status !== "loading" && hydrated`.
- **Data:** Feature modules follow `features/<name>/{api,queries,mutations,schemas,types}.ts`
  with TanStack React Query over a shared axios `apiClient` (`src/api/client.ts`).
  Query client at `src/lib/query-client.ts`. Errors via `getErrorMessage` /
  `isAuthError` from `src/lib/api-error.ts`.
- **No organizations code exists yet** — this is greenfield on the app side.

## API contract (backend already exists)

Base: `apiClient` (`baseURL` = `EXPO_PUBLIC_API_URL`), JWT via cookie (web) or
`Authorization` header (native). Both endpoints require an authenticated user.

### `GET /api/organizations/` — list (paginated, membership-scoped)

Returns only orgs the current user is a member of (creator is auto-added as an
admin member on create). Standard DRF page-number envelope:

```jsonc
{ "count": 12, "next": "…?page=2", "previous": null, "results": [ Organization, … ] }
```

`count: 0` / empty `results` ⇒ user has **no** organization ⇒ show the gate.

### `POST /api/organizations/` — create → `201 Organization`

Request body (only writable fields):

```jsonc
{ "name": "Home", "description": "optional" }
```

- `name` — required (string, max 255).
- `description` — optional (string).
- `default_expiration_warning_days` — optional, server-defaults to 30. **We do
  not send it** (not in the mockup); the server default applies.

Server sets `owner`/`created_by` to the requester and auto-creates the owner
`Membership` (admin) + a free `Subscription`. So the new org appears immediately
on the next `GET /api/organizations/`.

**Known error:** one FREE org per owner. A second create returns `400` with a DRF
`non_field_errors` array `["You already own a free organization."]`. Not expected
in the onboarding path (user has zero orgs) but handled generically via
`getErrorMessage`.

### `Organization` shape

```typescript
interface Organization {
  id: string;                              // UUID
  name: string;
  description: string;
  owner: string;                           // UUID of owner user
  default_expiration_warning_days: number; // default 30
  created_at: string;                      // ISO 8601
  updated_at: string;                      // ISO 8601
}
```

## Architecture

### 1. New feature module — `src/features/organizations/`

Mirrors the `data-fetching` skill layering.

- **`types.ts`** — `Organization`, `Paginated<T>`, `CreateOrganizationRequest`.
  (Reuse an existing shared pagination type if one already exists in the repo;
  otherwise define `Paginated<T>` here.)
- **`api.ts`** — plain async functions over `apiClient`:
  - `fetchOrganizations(): Promise<Paginated<Organization>>` → `GET /api/organizations/`.
  - `createOrganization(payload: CreateOrganizationRequest): Promise<Organization>`
    → `POST /api/organizations/`.
- **`queries.ts`**:
  - `organizationKeys = { all: ["organizations"] as const, list: () => [...organizationKeys.all, "list"] as const }`.
  - `useOrganizationsQuery()` — `useQuery` on the list key; `enabled` only when the
    user is signed in (the gate is the sole consumer for now). Returns the paginated
    payload; caller derives `hasOrganization`.
- **`mutations.ts`**:
  - `useCreateOrganizationMutation()` — `useMutation(createOrganization)` that on
    success **invalidates `organizationKeys.all`**. That refetch is what flips the
    gate; no manual navigation.
- **`schemas.ts`** — Zod schema (`forms` skill):
  - `name`: required string, trimmed, `min(1)` (with a friendly message), `max(255)`.
  - `description`: optional string (`.optional()` or default `""`); omit/empty ⇒
    not sent (or sent as empty, which the API accepts).

### 2. Gating logic — edit `src/app/_layout.tsx` (`RootNavigator`)

- Call `useOrganizationsQuery()` (internally `enabled: signedIn`).
- Derive `hasOrganization = (orgData?.count ?? 0) > 0`.
- **Splash hold:** in addition to the existing `status === "loading"` / `hydrated`
  gate, keep the full-screen loader while `signedIn && orgQuery.isPending`. This
  realizes the "hold the splash / no flash" decision — the user never sees the
  create-org screen flash before an existing org is confirmed.
- **Three declarative guard branches** (replacing the current two):
  1. `guard={!signedIn}` → `index`, `(auth)/login`, `(auth)/register`.
  2. `guard={signedIn && !hasOrganization}` → new `(onboarding)` group.
  3. `guard={signedIn && hasOrganization}` → `(protected)`.
- **Error handling:** if `signedIn && orgQuery.isError` (e.g. network failure), do
  **not** route blind. Render a full-screen error state with a **Retry** button
  (calls `orgQuery.refetch()`). This lives alongside the splash logic in the root
  layout so it short-circuits before the guard groups render. `isAuthError` cases
  are already handled by the auth interceptor (forces sign-out).

### 3. New route group — `src/app/(onboarding)/`

- `_layout.tsx` — a `Stack` with `headerShown: false` (same shape as the other
  groups).
- `create-organization.tsx` — thin route file that re-exports
  `CreateOrganizationScreen` from the feature module (mirrors how `(auth)/login.tsx`
  re-exports `LoginScreen`).
- Register `(onboarding)` as a `Stack.Screen` inside the new guard branch in
  `RootNavigator`.

### 4. The screen — `src/features/organizations/screens/CreateOrganizationScreen.tsx`

Themed recreation of the mockup. Styled entirely through theme tokens (`theming`
skill) and built cross-platform-safe for web + native (`web-styling` skill).

Layout, top to bottom:

- **Hero icon badge** — rounded-square accent-colored badge with a
  building/"add organization" glyph (use the app's existing icon set — verify which
  library the app already uses rather than adding a new one).
- **Title** — "Create your organization".
- **Subtitle** — "Every location and item you track lives inside an organization —
  it's your top-level workspace."
- **Tip card** — muted card: "Make it your **household**, **company**, or
  **business**. Not sure? Try one of these:" followed by three **suggestion chips**
  — `Home`, `Personal`, `Acme Co.` Tapping a chip **prefills the name field** (via
  RHF `setValue`) and focuses it.
- **Organization name** — labeled required text input, placeholder
  "e.g. Home, Personal, or Acme Co.", leading icon.
- **Description** — labeled optional multiline textarea, "Optional" affordance on
  the label row, placeholder "What does this organization keep track of?".
- **Create organization** — primary full-width button. **Disabled** until the name
  is valid, and shows a pending/spinner state while the mutation runs.
- **Footer helper** — "You'll be the owner. Add locations and invite people once
  your organization is set up."
- **Sign out** — a small, low-emphasis link (below the footer text) calling
  `useAuth().logout()`, so a user who signed into the wrong account isn't trapped.

Form wiring (`forms` skill): React Hook Form + `zodResolver(schemas)`,
`Controller`-wired to the themed inputs. Submit calls
`useCreateOrganizationMutation`. On mutation error, show an inline error message
derived from `getErrorMessage(error)` (covers network + the one-free-org 400).
Keyboard handling (dismiss / avoiding) consistent with existing auth screens.

## Data flow

```
CreateOrganizationScreen submit
  → useCreateOrganizationMutation → createOrganization() → POST → 201
  → onSuccess: invalidate organizationKeys.all
  → useOrganizationsQuery refetches → count > 0 → hasOrganization = true
  → RootNavigator guard swaps (onboarding) → (protected)
```

No imperative navigation anywhere — the gate is purely a function of query state.

## Error handling summary

| Failure | Behavior |
| --- | --- |
| Org check network error at the gate | Full-screen error + **Retry** (`refetch`) in root layout; no blind routing. |
| Org check 401 / auth expiry | Handled by existing auth interceptor → forces sign-out. |
| Create submit error (network / one-free-org 400) | Inline error on the screen via `getErrorMessage`; user stays on the screen. |
| Empty / invalid name | Zod validation blocks submit; button disabled + field error. |

## Testing

Follow existing repo conventions (match whatever test setup the auth feature
uses; if there is none, keep additions minimal and rely on the type-checker +
manual verification on web and native). Key things worth covering if a test
harness exists: the Zod schema (name required, description optional) and the
`hasOrganization` derivation (count 0 vs >0). Manual verification: log in as a
user with no org (see the gate), create one (land in the app), log in as a user
with an org (skip the gate).

## Files

**New**
- `src/features/organizations/types.ts`
- `src/features/organizations/api.ts`
- `src/features/organizations/queries.ts`
- `src/features/organizations/mutations.ts`
- `src/features/organizations/schemas.ts`
- `src/features/organizations/screens/CreateOrganizationScreen.tsx`
- `src/app/(onboarding)/_layout.tsx`
- `src/app/(onboarding)/create-organization.tsx`

**Edited**
- `src/app/_layout.tsx` — org query + splash hold + third guard branch + error state.
