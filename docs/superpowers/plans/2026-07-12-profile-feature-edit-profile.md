# Profile Feature + Edit Profile Screen Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Extract the Profile tab screen into a dedicated `profile` feature and add an Edit Profile screen where a signed-in user can change their first/last name and save it.

**Architecture:** `AuthContext` owns the cached `user`, so it gains an `updateProfile` action that calls `PATCH /api/users/me/` and updates state via `setUser`. A new presentational `profile` feature holds the schema, form, screens, and a thin mutation wrapping that action — mirroring the existing `login`/`useLoginMutation` split. Route files under `(tab3)` re-export the feature screens.

**Tech Stack:** Expo Router, React Hook Form + Zod (`@hookform/resolvers/zod`), TanStack React Query, NativeWind, Jest (`jest-expo`).

## Global Constraints

- Server state goes through React Query; the cached `user` is updated only via `AuthContext` actions (never a raw setter exposed to features).
- Forms use React Hook Form + Zod wired through `Controller` to the themed `@/components/ui/TextInput`.
- API errors are surfaced via `getErrorMessage` from `@/lib/api-error`.
- Name rules match `registerSchema`: trimmed, `min(1)`, `max(150)`.
- Route files under `src/app` only re-export a feature screen (`export { default } from ...`).
- Commit messages use Conventional Commits prefixes; **no `Co-Authored-By: Claude` trailer**.
- Test command: `npm test` (jest, `jest-expo` preset). Run scoped: `npm test -- <path>`.

---

### Task 1: `editProfileSchema` (schema + tests)

**Files:**
- Create: `src/features/profile/schemas.ts`
- Test: `src/features/profile/__tests__/schemas.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces: `editProfileSchema` (Zod object with `first_name: string`, `last_name: string`); `type EditProfileInput = { first_name: string; last_name: string }`.

- [ ] **Step 1: Write the failing test**

```ts
// src/features/profile/__tests__/schemas.test.ts
import { editProfileSchema } from "../schemas";

describe("editProfileSchema", () => {
  it("accepts valid first/last names", () => {
    const result = editProfileSchema.safeParse({
      first_name: "Jane",
      last_name: "Doe",
    });
    expect(result.success).toBe(true);
  });

  it("trims surrounding whitespace", () => {
    const result = editProfileSchema.safeParse({
      first_name: "  Jane  ",
      last_name: "  Doe  ",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.first_name).toBe("Jane");
      expect(result.data.last_name).toBe("Doe");
    }
  });

  it("rejects an empty first name", () => {
    const result = editProfileSchema.safeParse({
      first_name: "   ",
      last_name: "Doe",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].path).toEqual(["first_name"]);
    }
  });

  it("rejects a last name longer than 150 chars", () => {
    const result = editProfileSchema.safeParse({
      first_name: "Jane",
      last_name: "a".repeat(151),
    });
    expect(result.success).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/features/profile/__tests__/schemas.test.ts`
Expected: FAIL — cannot find module `../schemas`.

- [ ] **Step 3: Write minimal implementation**

```ts
// src/features/profile/schemas.ts
import { z } from "zod";

/** Edit-profile form. Name rules mirror `registerSchema`. */
export const editProfileSchema = z.object({
  first_name: z.string().trim().min(1, "First name is required").max(150),
  last_name: z.string().trim().min(1, "Last name is required").max(150),
});

export type EditProfileInput = z.infer<typeof editProfileSchema>;
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/features/profile/__tests__/schemas.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add src/features/profile/schemas.ts src/features/profile/__tests__/schemas.test.ts
git commit -m "feat: add editProfileSchema for profile editing"
```

---

### Task 2: Auth `updateMe` API + `updateProfile` context action

**Files:**
- Modify: `src/features/auth/api.ts` (add `updateMe` after `fetchMe`)
- Modify: `src/features/auth/context/AuthContext.tsx` (add `updateProfile` to the interface, implement it, add to the provider value)

**Interfaces:**
- Consumes: `apiClient` (`@/api/client`), `User` type, existing `setUser` state in `AuthContext`.
- Produces:
  - `updateMe(payload: { first_name: string; last_name: string }): Promise<User>` (exported from `auth/api.ts`).
  - `AuthContextValue.updateProfile: (payload: { first_name: string; last_name: string }) => Promise<void>` (available via `useAuth()`).

- [ ] **Step 1: Add `updateMe` to `auth/api.ts`**

Insert directly after the `fetchMe` function:

```ts
/** Update the current user's editable profile fields (name). */
export async function updateMe(payload: {
  first_name: string;
  last_name: string;
}): Promise<User> {
  const { data } = await apiClient.patch<User>("/api/users/me/", payload);
  return data;
}
```

(The `User` type is already imported in this file.)

- [ ] **Step 2: Add `updateProfile` to the context interface**

In `src/features/auth/context/AuthContext.tsx`, add to `interface AuthContextValue` after `register`:

```ts
  updateProfile: (payload: {
    first_name: string;
    last_name: string;
  }) => Promise<void>;
```

- [ ] **Step 3: Implement the `updateProfile` action**

In the `AuthProvider` body, after the `register` function and before `logout`:

```ts
  async function updateProfile(payload: {
    first_name: string;
    last_name: string;
  }) {
    const updated = await authApi.updateMe(payload);
    setUser(updated);
  }
```

- [ ] **Step 4: Expose it on the provider value**

Update the context value in the returned JSX:

```tsx
    <AuthContext
      value={{ status, user, login, register, updateProfile, logout }}
    >
      {children}
    </AuthContext>
```

- [ ] **Step 5: Typecheck**

Run: `npx tsc --noEmit`
Expected: no new errors from `auth/api.ts` or `AuthContext.tsx`.

- [ ] **Step 6: Commit**

```bash
git add src/features/auth/api.ts src/features/auth/context/AuthContext.tsx
git commit -m "feat: add updateProfile action to auth context"
```

---

### Task 3: `useUpdateProfileMutation`

**Files:**
- Create: `src/features/profile/mutations.ts`

**Interfaces:**
- Consumes: `useAuth` (`@/features/auth`), `EditProfileInput` (Task 1).
- Produces: `useUpdateProfileMutation()` — a React Query mutation whose `mutationFn` calls `updateProfile(input)` and returns `Promise<void>`; exposes `isPending`, `isError`, `error`, `mutate`, `mutateAsync`.

- [ ] **Step 1: Write the mutation**

```ts
// src/features/profile/mutations.ts
import { useMutation } from "@tanstack/react-query";

import { useAuth } from "@/features/auth";

import type { EditProfileInput } from "./schemas";

/**
 * Wraps the `updateProfile` session action so screens get a consistent React
 * Query lifecycle (`isPending`, `error`, `mutateAsync`). The auth context still
 * owns the cached `user` that this update refreshes.
 */
export function useUpdateProfileMutation() {
  const { updateProfile } = useAuth();
  return useMutation({
    mutationFn: (input: EditProfileInput) => updateProfile(input),
  });
}
```

- [ ] **Step 2: Typecheck**

Run: `npx tsc --noEmit`
Expected: no new errors. (`useAuth` now includes `updateProfile` from Task 2.)

- [ ] **Step 3: Commit**

```bash
git add src/features/profile/mutations.ts
git commit -m "feat: add useUpdateProfileMutation"
```

---

### Task 4: `EditProfileForm` component

**Files:**
- Create: `src/features/profile/components/EditProfileForm.tsx`

**Interfaces:**
- Consumes: `useAuth` (for current `user` defaults), `useUpdateProfileMutation` (Task 3), `editProfileSchema`/`EditProfileInput` (Task 1), `@/components/ui/{Button,Text,TextInput}`, `useThemeColors`, `getErrorMessage`, `router` from `expo-router`.
- Produces: `EditProfileForm` (default-exported-free named export) — renders the two name inputs + save button; on success calls `router.back()`.

- [ ] **Step 1: Write the component**

```tsx
// src/features/profile/components/EditProfileForm.tsx
import { zodResolver } from "@hookform/resolvers/zod";
import { router } from "expo-router";
import { User } from "lucide-react-native";
import { Controller, useForm } from "react-hook-form";
import { View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { TextInput } from "@/components/ui/TextInput";
import { useAuth } from "@/features/auth";
import { useThemeColors } from "@/hooks/useThemeColors";
import { getErrorMessage } from "@/lib/api-error";

import { useUpdateProfileMutation } from "../mutations";
import { editProfileSchema, type EditProfileInput } from "../schemas";

/** Edit the signed-in user's name. Saving updates the cached user and pops. */
export function EditProfileForm() {
  const colors = useThemeColors();
  const { user } = useAuth();
  const updateMutation = useUpdateProfileMutation();
  const { control, handleSubmit, formState } = useForm<EditProfileInput>({
    resolver: zodResolver(editProfileSchema),
    defaultValues: {
      first_name: user?.first_name ?? "",
      last_name: user?.last_name ?? "",
    },
  });

  const onSubmit = handleSubmit((values) => {
    updateMutation.mutate(values, {
      onSuccess: () => router.back(),
    });
  });

  return (
    <View className="gap-6">
      <View className="gap-4">
        <Controller
          control={control}
          name="first_name"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              label="First name"
              icon={<User size={16} color={colors.textMuted} />}
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={formState.errors.first_name?.message}
              placeholder="Jane"
              autoCapitalize="words"
              autoComplete="given-name"
              textContentType="givenName"
            />
          )}
        />
        <Controller
          control={control}
          name="last_name"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              label="Last name"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={formState.errors.last_name?.message}
              placeholder="Doe"
              autoCapitalize="words"
              autoComplete="family-name"
              textContentType="familyName"
              returnKeyType="go"
              onSubmitEditing={onSubmit}
            />
          )}
        />
      </View>

      {updateMutation.isError ? (
        <Text variant="bodySmall" tone="error">
          {getErrorMessage(updateMutation.error)}
        </Text>
      ) : null}

      <Button
        label="Save changes"
        onPress={onSubmit}
        loading={updateMutation.isPending}
      />
    </View>
  );
}
```

- [ ] **Step 2: Typecheck**

Run: `npx tsc --noEmit`
Expected: no new errors.

- [ ] **Step 3: Commit**

```bash
git add src/features/profile/components/EditProfileForm.tsx
git commit -m "feat: add EditProfileForm"
```

---

### Task 5: `EditProfileScreen`

**Files:**
- Create: `src/features/profile/screens/EditProfileScreen.tsx`

**Interfaces:**
- Consumes: `EditProfileForm` (Task 4), `useHeaderHeight` (`expo-router/react-navigation`), `SafeAreaView`, themed classes.
- Produces: `EditProfileScreen` (default export) — keyboard-avoiding scroll wrapper rendering `EditProfileForm`. Mirrors `RegisterScreen`'s layout.

- [ ] **Step 1: Write the screen**

```tsx
// src/features/profile/screens/EditProfileScreen.tsx
import { useHeaderHeight } from "expo-router/react-navigation";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { EditProfileForm } from "../components/EditProfileForm";

export default function EditProfileScreen() {
  // This screen shows a nav header, so KeyboardAvoidingView offsets by its
  // height (same reasoning as RegisterScreen).
  const headerHeight = useHeaderHeight();

  return (
    <SafeAreaView
      className="flex-1 bg-background"
      edges={["bottom", "left", "right"]}
    >
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={headerHeight}
      >
        <ScrollView
          contentContainerClassName="flex-grow px-6 py-8"
          keyboardShouldPersistTaps="handled"
        >
          <View className="w-full max-w-md gap-6 self-center">
            <EditProfileForm />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
```

- [ ] **Step 2: Typecheck**

Run: `npx tsc --noEmit`
Expected: no new errors.

- [ ] **Step 3: Commit**

```bash
git add src/features/profile/screens/EditProfileScreen.tsx
git commit -m "feat: add EditProfileScreen"
```

---

### Task 6: `ProfileScreen` (moved into the feature, with Edit action)

**Files:**
- Create: `src/features/profile/screens/ProfileScreen.tsx`

**Interfaces:**
- Consumes: `useAuth`, `useLogoutMutation` (`@/features/auth`), `ThemeToggle`, `@/components/ui/{Button,Card,Text}`, `router` from `expo-router`, `Pressable` from `react-native`.
- Produces: `ProfileScreen` (default export). Route file re-exports it (Task 7).

- [ ] **Step 1: Write the screen**

Copy the current screen from `src/app/(protected)/(tab3)/index.tsx` and add an "Edit" action to the Account card header. Full file:

```tsx
// src/features/profile/screens/ProfileScreen.tsx
import { router } from "expo-router";
import { Pressable, View } from "react-native";

import { ThemeToggle } from "@/components/ThemeToggle";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Text } from "@/components/ui/Text";
import { useAuth, useLogoutMutation } from "@/features/auth";

export default function ProfileScreen() {
  const { user } = useAuth();
  const logoutMutation = useLogoutMutation();

  return (
    <View className="flex-1 bg-background">
      <View className="w-full max-w-2xl flex-1 gap-6 self-center px-6 pt-4">
        {user?.first_name && <Text variant="h2">Hi, {user.first_name}</Text>}

        <Card>
          <Card.Header className="flex-row items-center justify-between">
            <Text variant="title">Account</Text>
            <Pressable
              onPress={() => router.push("/edit-profile")}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Edit profile"
            >
              <Text tone="primary" variant="bodySmall" className="font-semibold">
                Edit
              </Text>
            </Pressable>
          </Card.Header>
          <Card.Content>
            <Row label="Name" value={user?.full_name || "—"} />
            <Row label="Email" value={user?.email ?? "—"} />
          </Card.Content>
        </Card>

        <View className="gap-3">
          <ThemeToggle />
          <Button
            label="Log out"
            onPress={() => logoutMutation.mutate()}
            loading={logoutMutation.isPending}
          />
        </View>
      </View>
    </View>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row items-center justify-between">
      <Text variant="bodySmall" tone="muted">
        {label}
      </Text>
      <Text variant="bodySmall">{value}</Text>
    </View>
  );
}
```

Note: `Card.Header` applies `gap-1`; adding `flex-row items-center justify-between` overrides layout to place the Edit action opposite the title.

- [ ] **Step 2: Typecheck**

Run: `npx tsc --noEmit`
Expected: no new errors.

- [ ] **Step 3: Commit**

```bash
git add src/features/profile/screens/ProfileScreen.tsx
git commit -m "feat: add ProfileScreen with edit action to profile feature"
```

---

### Task 7: Wire routes + feature index

**Files:**
- Create: `src/features/profile/index.ts`
- Modify: `src/app/(protected)/(tab3)/index.tsx` (replace inline screen with re-export)
- Create: `src/app/(protected)/(tab3)/edit-profile.tsx`
- Modify: `src/app/(protected)/(tab3)/_layout.tsx` (register the `edit-profile` screen)

**Interfaces:**
- Consumes: `ProfileScreen` (Task 6), `EditProfileScreen` (Task 5).
- Produces: navigable `/edit-profile` route in the tab3 stack; Profile tab renders the feature's `ProfileScreen`.

- [ ] **Step 1: Create the feature public surface**

```ts
// src/features/profile/index.ts
/**
 * Public surface of the profile feature. Route files re-export the screens
 * directly (matching the auth feature); this index documents the feature's
 * public API for any in-app importers.
 */
export { default as ProfileScreen } from "./screens/ProfileScreen";
export { default as EditProfileScreen } from "./screens/EditProfileScreen";
```

- [ ] **Step 2: Replace the Profile route with a re-export**

Overwrite `src/app/(protected)/(tab3)/index.tsx` entirely with:

```tsx
export { default } from "@/features/profile/screens/ProfileScreen";
```

- [ ] **Step 3: Add the edit-profile route file**

```tsx
// src/app/(protected)/(tab3)/edit-profile.tsx
export { default } from "@/features/profile/screens/EditProfileScreen";
```

- [ ] **Step 4: Register the screen in the tab3 stack**

In `src/app/(protected)/(tab3)/_layout.tsx`, add below the existing `index` screen:

```tsx
      <Stack.Screen name="index" options={{ title: "Profile" }} />
      <Stack.Screen name="edit-profile" options={{ title: "Edit profile" }} />
```

- [ ] **Step 5: Typecheck**

Run: `npx tsc --noEmit`
Expected: no new errors.

- [ ] **Step 6: Commit**

```bash
git add "src/app/(protected)/(tab3)/index.tsx" "src/app/(protected)/(tab3)/edit-profile.tsx" "src/app/(protected)/(tab3)/_layout.tsx" src/features/profile/index.ts
git commit -m "feat: wire profile feature routes and edit-profile screen"
```

---

### Task 8: Verify end-to-end

**Files:** none (manual + automated verification).

- [ ] **Step 1: Run the full test suite**

Run: `npm test`
Expected: PASS, including the new `schemas.test.ts`.

- [ ] **Step 2: Typecheck the whole project**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 3: Lint the new/changed files**

Run: `npm run lint`
Expected: no new errors/warnings in `src/features/profile/**` or the tab3 route files.

- [ ] **Step 4: Drive the flow (per the `run` / `web-styling` skills)**

Start the app, sign in, open the Profile tab, tap **Edit** in the Account card, change the first/last name, tap **Save changes**. Confirm: it navigates back, and the greeting + Account "Name" row reflect the new name without a manual refresh. Verify on web too (this app ships to web).

---

## Notes for the implementer

- **Verification before completion:** Do not claim the feature works until Task 8's commands have been run and the flow driven. Evidence before assertions.
- **`web-styling`:** The screens use only cross-platform primitives (`View`, `ScrollView`, `Pressable`, `KeyboardAvoidingView`) and NativeWind classes — no native-only modules — so they render on web. Still verify in the browser.
- **`nomenclature`:** The `User` icon on the first-name field matches the register form's usage; keep labels as "First name" / "Last name" / "Edit" / "Save changes".
