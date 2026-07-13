# Profile feature + Edit Profile screen — design

_Date: 2026-07-12_

## Goal

Extract the Profile tab screen into a dedicated `profile` feature and add an
**Edit Profile** screen where a signed-in user can change their first and last
name and save it. Saving persists to the backend and immediately updates the
name shown across the app.

## Context

- The Profile screen currently lives inline at
  `src/app/(protected)/(tab3)/index.tsx` and imports session state from the
  `auth` feature (`useAuth`, `useLogoutMutation`).
- The authenticated `user` is held in `AuthContext` state (`setUser`). Today
  there is **no way to update that cached user** after login — the only writes
  are `login`, `register`, and `logout`.
- Features follow a consistent layout (`screens/`, `components/`, `api.ts`,
  `mutations.ts`, `schemas.ts`, `index.ts`); route files under `src/app` just
  re-export a screen (e.g. `(auth)/register.tsx` →
  `@/features/auth/screens/RegisterScreen`).
- Forms use React Hook Form + Zod via `@hookform/resolvers/zod`, wired to the
  themed `TextInput` through `Controller`, submitting through a mutation.
- The backend already exposes `PATCH /api/users/me/`, which returns the updated
  `User` (including the derived `full_name`).

## Approach — AuthContext owns the update action

Saving a name edit must (1) call `PATCH /api/users/me/` and (2) refresh the
cached `user` so `ProfileScreen`'s greeting and Account card update instantly.

`AuthContext` owns the `user` state, so it owns the update. We add an
`updateProfile` action alongside `login`/`register`/`logout`. The new `profile`
feature stays presentational and wraps that action in a mutation — mirroring how
`useLoginMutation` wraps `login`. This keeps all `User` state changes funnelled
through auth and avoids exposing a raw setter or duplicating knowledge of the
users endpoint outside the auth feature.

## Changes

### New feature: `src/features/profile/`

- **`schemas.ts`** — `editProfileSchema`:
  - `first_name`: `z.string().trim().min(1, "First name is required").max(150)`
  - `last_name`: `z.string().trim().min(1, "Last name is required").max(150)`
  - export `type EditProfileInput = z.infer<typeof editProfileSchema>`
  - (Same name rules as `registerSchema`.)
- **`mutations.ts`** — `useUpdateProfileMutation()` wrapping
  `useAuth().updateProfile`, matching the shape of the existing auth mutations.
- **`components/EditProfileForm.tsx`** — RHF + Zod + `Controller` + themed
  `TextInput`. `defaultValues` come from the current `user`. Submit button shows
  `loading` while pending; API errors render above the button via
  `getErrorMessage`. On success, `router.back()` returns to the Profile screen.
- **`screens/ProfileScreen.tsx`** — the current Profile screen moved here,
  with an **"Edit" action in the Account card header** (right-aligned with the
  "Account" title) that pushes `/edit-profile`.
- **`screens/EditProfileScreen.tsx`** — themed header + keyboard-avoiding scroll
  wrapper (mirrors `RegisterScreen`), rendering `EditProfileForm`.
- **`index.ts`** — public exports for the two screens (imported by the route
  files).

### Auth feature (small additions)

- **`api.ts`** — add
  `updateMe(payload: { first_name: string; last_name: string }): Promise<User>`
  calling `apiClient.patch<User>("/api/users/me/", payload)`, co-located with
  `fetchMe`.
- **`context/AuthContext.tsx`** — add an `updateProfile` action:
  `const updated = await authApi.updateMe(payload); setUser(updated);`
  Add it to `AuthContextValue` and the provider's context value.

### App routes

- **`(tab3)/index.tsx`** — replace inline screen with
  `export { default } from "@/features/profile/screens/ProfileScreen";`
- **`(tab3)/edit-profile.tsx`** (new) —
  `export { default } from "@/features/profile/screens/EditProfileScreen";`
- **`(tab3)/_layout.tsx`** — register
  `<Stack.Screen name="edit-profile" options={{ title: "Edit profile" }} />`.

## Data flow

Edit button → push `/edit-profile` → form submits → `updateProfile(payload)` →
`PATCH /api/users/me/` → `setUser(response)` → `router.back()` → ProfileScreen
reflects the new `first_name` / `full_name`.

## Error handling

- Field-level validation via Zod (empty / too long), shown inline on each input.
- API errors surfaced above the save button through `getErrorMessage`.
- Save button disabled/`loading` during the request.
- Navigate back only on success; on error the user stays on the form.

## Testing

- Unit-test `editProfileSchema`: trims whitespace, rejects empty, enforces the
  150-char cap.
- Form wiring, the mutation, and the endpoint follow existing, already-covered
  patterns (`RegisterForm`, auth mutations, `api.ts`).

## Out of scope

- Editing email (identity/verification concerns) — names only.
- Avatar / password change.
- Optimistic updates — a single quick `setUser` on success is sufficient.
