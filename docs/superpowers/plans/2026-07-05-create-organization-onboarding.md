# Create-Organization Onboarding Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** After login, gate the main app behind organization membership — show a themed "Create your organization" screen when the signed-in user has zero organizations, and route them into the app once one exists (or is created).

**Architecture:** A new `src/features/organizations/` feature exposes a React Query `useOrganizationsQuery` (org-existence check) and a `useCreateOrganizationMutation`. The root layout's declarative `RootNavigator` guards (`<Stack.Protected>`) gain a third branch driven by that query — no imperative navigation. Creating an org invalidates the query; the refetch flips the guard automatically. A new `(onboarding)` route group hosts the create screen.

**Tech Stack:** Expo Router (SDK 56), TanStack React Query v5, React Hook Form 7 + Zod v4, NativeWind 4 (semantic classes) + `useThemeColors`, `lucide-react-native`, axios (`apiClient`).

## Global Constraints

Every task's requirements implicitly include this section.

- **Expo SDK 56.** Per `AGENTS.md`, read the versioned docs at https://docs.expo.dev/versions/v56.0.0/ before writing Expo/Router code.
- **No test runner exists.** `package.json` has no `test` script and no jest/testing-library. Do NOT add one (out of scope). Per-task verification is: `npx tsc --noEmit` (must pass clean) + `npm run lint` (no new errors) + manual verification on **web and native** for UI tasks. This overrides the default unit-test TDD loop, per the approved spec's testing section.
- **Server state → React Query only** (`data-fetching` skill). Feature layering: `api.ts` (plain async over `apiClient`) → `queries.ts`/`mutations.ts` (hooks) → components. Query keys are feature-namespaced arrays exported as a `keys` object. Invalidate in `onSuccess`.
- **Forms → React Hook Form + Zod** via `@hookform/resolvers/zod`, `Controller`-wired to the shared inputs (`forms` skill). Zod is **v4** — use top-level `z.email(...)`, `z.infer`.
- **Styling → theme tokens only** (`theming` skill): semantic NativeWind classes (`bg-background`, `bg-surface`, `bg-card`, `bg-primary`, `border-border`, `text-text`, `text-text-muted`, `text-primary`, `text-primary-foreground`, radii `rounded-brand-btn`/`rounded-brand-card`/`rounded-brand-input`) OR `useThemeColors()` for imperative props (icon `color`, `placeholderTextColor`). **No hardcoded hex.** `useThemeColors()` keys: `background, surface, surfaceStrong, card, border, textMain, textMuted, primary, primaryForeground, accent, success, error, warning, info`.
- **Cross-platform** (`web-styling` skill): must render and work on web AND native. No native-only modules, no fixed pixel layouts that break the browser.
- **Icons → `lucide-react-native` only.** Named PascalCase imports; `size` (number) + `color` (string). Use `Building2` (org) and `Lightbulb` (tip).
- **Shared component APIs** (copy-paste reminders):
  - `Button` (`@/components/ui/Button`): props `label` (NOT `title`), `variant?`, `loading?`, plus `PressableProps` (`onPress`, `disabled`). `disabled || loading` greys + disables.
  - `TextInput` (`@/components/ui/TextInput`): props `label?`, `error?`, `icon?` (leading, inside field), plus all RN `TextInputProps` (`value`, `onChangeText`, `onBlur`, `placeholder`, etc.). No `leftIcon`, no `onChange`.
  - `Text` (`@/components/ui/Text`): props `variant` (`h1`,`h2`,`label`,`bodySmall`,…), `tone` (`default`,`muted`,`primary`,`error`,…), `className`.
- **Commits → Conventional Commits** (`commits` skill), `feat:` for these. End every commit body with:
  `Co-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>`

## Backend contract (already exists — do not change)

- `GET /api/organizations/` → **paginated**, membership-scoped. `{ count, next, previous, results: Organization[] }`. `count: 0` ⇒ no org.
- `POST /api/organizations/` → `201 Organization`. Body: `{ name (required), description? }`. Do NOT send `default_expiration_warning_days` (server defaults it). Creator is auto-made owner/admin, so the org appears on the next GET.
- Both require auth (handled by `apiClient` + interceptor). One-FREE-org-per-owner returns `400` `non_field_errors` — surfaced generically via `getErrorMessage`.

---

## Task 1: Organizations data contracts + API client

**Files:**
- Create: `src/features/organizations/types.ts`
- Create: `src/features/organizations/schemas.ts`
- Create: `src/features/organizations/api.ts`

**Interfaces:**
- Consumes: `apiClient` from `@/api/client` (named export, axios instance, `baseURL` set).
- Produces:
  - `interface Organization { id: string; name: string; description: string; owner: string; default_expiration_warning_days: number; created_at: string; updated_at: string }`
  - `interface Paginated<T> { count: number; next: string | null; previous: string | null; results: T[] }`
  - `interface CreateOrganizationRequest { name: string; description?: string }`
  - `createOrganizationSchema` (Zod) + `type CreateOrganizationInput = z.infer<typeof createOrganizationSchema>` (`{ name: string; description?: string }`)
  - `fetchOrganizations(): Promise<Paginated<Organization>>`
  - `createOrganization(payload: CreateOrganizationRequest): Promise<Organization>`

- [ ] **Step 1: Create `types.ts`**

```ts
// src/features/organizations/types.ts

/** An organization — the top-level workspace every location/item belongs to. */
export interface Organization {
  id: string; // UUID
  name: string;
  description: string;
  owner: string; // UUID of the owner user
  default_expiration_warning_days: number;
  created_at: string; // ISO 8601
  updated_at: string; // ISO 8601
}

/** DRF page-number pagination envelope. */
export interface Paginated<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

/** Request body for creating an organization (writable fields only). */
export interface CreateOrganizationRequest {
  name: string;
  description?: string;
}
```

- [ ] **Step 2: Create `schemas.ts`**

```ts
// src/features/organizations/schemas.ts
import { z } from "zod";

/**
 * Create-organization form. `name` is required (the API rejects blank names);
 * `description` is optional and stripped when empty before the request.
 */
export const createOrganizationSchema = z.object({
  name: z.string().trim().min(1, "Organization name is required").max(255),
  description: z.string().trim().max(1000).optional(),
});

export type CreateOrganizationInput = z.infer<typeof createOrganizationSchema>;
```

- [ ] **Step 3: Create `api.ts`**

```ts
// src/features/organizations/api.ts
import { apiClient } from "@/api/client";

import type {
  CreateOrganizationRequest,
  Organization,
  Paginated,
} from "./types";

/** List the current user's organizations (paginated, membership-scoped). */
export async function fetchOrganizations(): Promise<Paginated<Organization>> {
  const { data } = await apiClient.get<Paginated<Organization>>(
    "/api/organizations/",
  );
  return data;
}

/** Create an organization; the requester becomes its owner/admin. */
export async function createOrganization(
  payload: CreateOrganizationRequest,
): Promise<Organization> {
  const { data } = await apiClient.post<Organization>(
    "/api/organizations/",
    payload,
  );
  return data;
}
```

- [ ] **Step 4: Type-check**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 5: Lint**

Run: `npm run lint`
Expected: no new errors/warnings for the new files.

- [ ] **Step 6: Commit**

```bash
git add src/features/organizations/types.ts src/features/organizations/schemas.ts src/features/organizations/api.ts
git commit -m "$(cat <<'EOF'
feat: add organizations data contracts and API client

Types (Organization, Paginated, CreateOrganizationRequest), the Zod
create schema, and the fetch/create functions over the shared apiClient.

Co-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>
EOF
)"
```

---

## Task 2: Organizations React Query hooks

**Files:**
- Create: `src/features/organizations/queries.ts`
- Create: `src/features/organizations/mutations.ts`

**Interfaces:**
- Consumes: `fetchOrganizations`, `createOrganization` from `./api`; `CreateOrganizationRequest` from `./types`.
- Produces:
  - `organizationKeys = { all: ["organizations"], list: () => ["organizations", "list"] }`
  - `useOrganizationsQuery(options?: { enabled?: boolean })` → React Query result of `Paginated<Organization>`.
  - `useCreateOrganizationMutation()` → mutation taking `CreateOrganizationRequest`, invalidating `organizationKeys.all` on success.

- [ ] **Step 1: Create `queries.ts`**

```ts
// src/features/organizations/queries.ts
import { useQuery } from "@tanstack/react-query";

import { fetchOrganizations } from "./api";

/** Feature-namespaced query keys — reads and invalidations share these. */
export const organizationKeys = {
  all: ["organizations"] as const,
  list: () => [...organizationKeys.all, "list"] as const,
};

/**
 * The current user's organizations. Used by the root gate to decide whether to
 * show onboarding, so it accepts `enabled` to stay idle while signed out.
 */
export function useOrganizationsQuery(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: organizationKeys.list(),
    queryFn: fetchOrganizations,
    enabled: options?.enabled ?? true,
  });
}
```

- [ ] **Step 2: Create `mutations.ts`**

```ts
// src/features/organizations/mutations.ts
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { createOrganization } from "./api";
import { organizationKeys } from "./queries";
import type { CreateOrganizationRequest } from "./types";

/**
 * Create an organization. On success, invalidate the org list so the root
 * gate refetches, sees a non-empty list, and routes into the app — no manual
 * navigation.
 */
export function useCreateOrganizationMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateOrganizationRequest) =>
      createOrganization(payload),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: organizationKeys.all }),
  });
}
```

- [ ] **Step 3: Type-check**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 4: Lint**

Run: `npm run lint`
Expected: no new errors/warnings.

- [ ] **Step 5: Commit**

```bash
git add src/features/organizations/queries.ts src/features/organizations/mutations.ts
git commit -m "$(cat <<'EOF'
feat: add organizations query and create mutation

useOrganizationsQuery (enabled-gated org-existence check) and
useCreateOrganizationMutation that invalidates the org list on success.

Co-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>
EOF
)"
```

---

## Task 3: Support multiline in the shared `TextInput`

The mockup's Description field is a multi-line textarea, but `TextInput` is locked to a fixed `h-12` row and centers its content — it clips multiline text. Add a **non-breaking** multiline branch: default (single-line) rendering is unchanged; when `multiline` is passed, the container grows and aligns to the top. This keeps the Description field on the shared, themed component instead of a one-off.

**Files:**
- Modify: `src/components/ui/TextInput.tsx`

**Interfaces:**
- Consumes: nothing new.
- Produces: `TextInput` now honors RN's `multiline` prop (and a caller-supplied `style` height) without breaking single-line callers (login/register).

- [ ] **Step 1: Read the current file**

Read `src/components/ui/TextInput.tsx` in full so the edit targets the exact current text.

- [ ] **Step 2: Compute an `isMultiline` flag**

Inside the component body, just after `const isPassword = Boolean(secureTextEntry);`, add:

```tsx
  // Multiline fields (e.g. a description textarea) can't live in the fixed-height
  // single-line row; grow the container and top-align instead.
  const isMultiline = Boolean(props.multiline);
```

- [ ] **Step 3: Make the row container height conditional**

Replace this line:

```tsx
      <View
        className={`h-12 flex-row items-center rounded-brand-input border bg-surface px-4 ${stateClass}`}
      >
```

with:

```tsx
      <View
        className={`flex-row rounded-brand-input border bg-surface px-4 ${
          isMultiline ? "min-h-[112px] items-start py-3" : "h-12 items-center"
        } ${stateClass}`}
      >
```

- [ ] **Step 4: Top-align a leading icon when multiline**

Replace:

```tsx
        {icon ? <View className="mr-2 shrink-0">{icon}</View> : null}
```

with:

```tsx
        {icon ? (
          <View className={`mr-2 shrink-0 ${isMultiline ? "mt-0.5" : ""}`}>
            {icon}
          </View>
        ) : null}
```

- [ ] **Step 5: Top-align the text for multiline**

Replace the `RNTextInput` `style` array:

```tsx
          style={[{ fontSize: 16 }, webHideOutline, props.style]}
```

with:

```tsx
          style={[
            { fontSize: 16 },
            isMultiline ? { textAlignVertical: "top" } : null,
            webHideOutline,
            props.style,
          ]}
```

- [ ] **Step 6: Type-check**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 7: Lint**

Run: `npm run lint`
Expected: no new errors/warnings.

- [ ] **Step 8: Manual regression — single-line still correct**

Run `npm run web`, open `/login` and `/register`. Confirm the email/password/name inputs look and behave exactly as before (fixed height, vertically centered text, focus ring, password eye toggle). The `multiline` path is unused here, so nothing should change.

- [ ] **Step 9: Commit**

```bash
git add src/components/ui/TextInput.tsx
git commit -m "$(cat <<'EOF'
feat: support multiline in shared TextInput

Adds a non-breaking multiline branch (taller container, top-aligned text
and icon) so textarea fields can reuse the themed input. Single-line
callers are unchanged.

Co-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>
EOF
)"
```

---

## Task 4: Create-organization screen + `(onboarding)` route group

**Files:**
- Create: `src/features/organizations/screens/CreateOrganizationScreen.tsx`
- Create: `src/app/(onboarding)/_layout.tsx`
- Create: `src/app/(onboarding)/create-organization.tsx`

**Interfaces:**
- Consumes: `useCreateOrganizationMutation` (`../mutations`), `createOrganizationSchema` + `CreateOrganizationInput` (`../schemas`), `useLogoutMutation` (`@/features/auth`), shared `Button`/`Text`/`TextInput`, `useThemeColors`, `getErrorMessage`.
- Produces: `CreateOrganizationScreen` (default export) reachable at route `/create-organization` inside the `(onboarding)` group.

- [ ] **Step 1: Create the screen `CreateOrganizationScreen.tsx`**

```tsx
// src/features/organizations/screens/CreateOrganizationScreen.tsx
import { zodResolver } from "@hookform/resolvers/zod";
import { Stack } from "expo-router";
import { Building2, Lightbulb } from "lucide-react-native";
import { Controller, useForm } from "react-hook-form";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { TextInput } from "@/components/ui/TextInput";
import { useLogoutMutation } from "@/features/auth";
import { useThemeColors } from "@/hooks/useThemeColors";
import { getErrorMessage } from "@/lib/api-error";

import { useCreateOrganizationMutation } from "../mutations";
import {
  createOrganizationSchema,
  type CreateOrganizationInput,
} from "../schemas";

/** Suggested names shown as tap-to-fill chips (matches the mockup). */
const NAME_SUGGESTIONS = ["Home", "Personal", "Acme Co."] as const;

/**
 * Post-login onboarding gate: prompts a user with no organization to create
 * one. On success the root gate refetches and routes into the app.
 */
export default function CreateOrganizationScreen() {
  const colors = useThemeColors();
  const createMutation = useCreateOrganizationMutation();
  const logoutMutation = useLogoutMutation();

  const { control, handleSubmit, setValue, formState } =
    useForm<CreateOrganizationInput>({
      resolver: zodResolver(createOrganizationSchema),
      defaultValues: { name: "", description: "" },
      // Keep the submit button's enabled state in sync as the user types.
      mode: "onChange",
    });

  const onSubmit = handleSubmit((values) => {
    const description = values.description?.trim();
    createMutation.mutate({
      name: values.name.trim(),
      // Omit an empty description rather than sending "".
      ...(description ? { description } : {}),
    });
  });

  return (
    <SafeAreaView
      className="flex-1 bg-background"
      edges={["top", "bottom", "left", "right"]}
    >
      <Stack.Screen options={{ headerShown: false }} />
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerClassName="flex-grow px-6 py-8"
          keyboardShouldPersistTaps="handled"
        >
          <View className="w-full max-w-md flex-1 gap-8 self-center">
            {/* Hero mark + heading */}
            <View className="items-center gap-4">
              <View className="h-20 w-20 items-center justify-center rounded-3xl bg-primary">
                <Building2 size={36} color={colors.primaryForeground} />
              </View>
              <View className="items-center gap-2">
                <Text variant="h2" className="text-center">
                  Create your organization
                </Text>
                <Text tone="muted" className="text-center">
                  Every location and item you track lives inside an organization
                  — it&apos;s your top-level workspace.
                </Text>
              </View>
            </View>

            {/* Tip card with tap-to-fill suggestion chips */}
            <View className="gap-3 rounded-brand-card border border-border bg-surface p-4">
              <View className="flex-row gap-2">
                <Lightbulb size={18} color={colors.accent} />
                <Text tone="muted" variant="bodySmall" className="flex-1">
                  Make it your household, company, or business. Not sure? Try one
                  of these:
                </Text>
              </View>
              <View className="flex-row flex-wrap gap-2">
                {NAME_SUGGESTIONS.map((suggestion) => (
                  <Pressable
                    key={suggestion}
                    onPress={() =>
                      setValue("name", suggestion, {
                        shouldValidate: true,
                        shouldDirty: true,
                      })
                    }
                    className="rounded-brand-btn border border-border bg-card px-4 py-2 active:opacity-80"
                  >
                    <Text
                      tone="primary"
                      variant="bodySmall"
                      className="font-semibold"
                    >
                      {suggestion}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            {/* Fields */}
            <View className="gap-4">
              <Controller
                control={control}
                name="name"
                render={({ field: { onChange, onBlur, value } }) => (
                  <TextInput
                    label="Organization name"
                    icon={<Building2 size={16} color={colors.textMuted} />}
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    error={formState.errors.name?.message}
                    placeholder="e.g. Home, Personal, or Acme Co."
                    autoCapitalize="words"
                    returnKeyType="next"
                  />
                )}
              />
              <Controller
                control={control}
                name="description"
                render={({ field: { onChange, onBlur, value } }) => (
                  <View className="gap-1.5">
                    <View className="flex-row items-center justify-between">
                      <Text variant="label" tone="muted">
                        Description
                      </Text>
                      <Text variant="label" tone="muted">
                        Optional
                      </Text>
                    </View>
                    <TextInput
                      value={value}
                      onChangeText={onChange}
                      onBlur={onBlur}
                      error={formState.errors.description?.message}
                      placeholder="What does this organization keep track of?"
                      multiline
                      numberOfLines={4}
                      style={{ height: 96 }}
                    />
                  </View>
                )}
              />
            </View>

            {createMutation.isError ? (
              <Text variant="bodySmall" tone="error">
                {getErrorMessage(createMutation.error)}
              </Text>
            ) : null}

            {/* Actions pinned toward the bottom */}
            <View className="mt-auto gap-4">
              <Button
                label="Create organization"
                onPress={onSubmit}
                loading={createMutation.isPending}
                disabled={!formState.isValid}
              />
              <Text tone="muted" variant="bodySmall" className="text-center">
                You&apos;ll be the owner. Add locations and invite people once
                your organization is set up.
              </Text>
              <Pressable
                className="self-center"
                hitSlop={8}
                onPress={() => logoutMutation.mutate()}
                disabled={logoutMutation.isPending}
              >
                <Text tone="muted" variant="bodySmall" className="font-semibold">
                  Sign out
                </Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
```

- [ ] **Step 2: Create the group layout `(onboarding)/_layout.tsx`**

```tsx
// src/app/(onboarding)/_layout.tsx
import { Stack } from "expo-router";

/** Onboarding stack (header hidden) — currently just the create-org gate. */
export default function OnboardingLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
```

- [ ] **Step 3: Create the route entry `(onboarding)/create-organization.tsx`**

```tsx
// src/app/(onboarding)/create-organization.tsx
// Route entry — the screen lives in the organizations feature.
export { default } from "@/features/organizations/screens/CreateOrganizationScreen";
```

- [ ] **Step 4: Type-check**

Run: `npx tsc --noEmit`
Expected: no errors. (In particular, `variant`/`tone` props must be valid `Text` unions — a typo fails here.)

- [ ] **Step 5: Lint**

Run: `npm run lint`
Expected: no new errors/warnings.

- [ ] **Step 6: Manual verification — screen renders (temporary direct nav)**

The gate isn't wired yet (Task 5), so verify the screen in isolation. Run `npm run web`, sign in, then manually visit `/create-organization` in the browser URL bar. Confirm:
- Hero badge, title, subtitle render with theme colors (dark background, indigo badge).
- Tip card shows the three chips; tapping a chip fills the name field.
- Name is required (the button is disabled/greyed until a name is entered — matches the mockup's disabled state).
- Description is a multi-line box that grows text top-aligned.
- Layout is not horizontally scrollable and looks correct on a narrow (phone-width) browser window.

Do NOT submit yet (submitting would create a real org and, once Task 5 lands, route you into the app — fine to test there).

- [ ] **Step 7: Commit**

```bash
git add "src/features/organizations/screens/CreateOrganizationScreen.tsx" "src/app/(onboarding)/_layout.tsx" "src/app/(onboarding)/create-organization.tsx"
git commit -m "$(cat <<'EOF'
feat: add create-organization onboarding screen

Themed recreation of the create-org mockup (hero, tip card with
tap-to-fill chips, required name, optional description, sign-out escape
hatch) wired to RHF + Zod and the create mutation, in a new (onboarding)
route group.

Co-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>
EOF
)"
```

---

## Task 5: Gate app entry on organization membership

Wire the org-existence check into `RootNavigator`: hold the splash until the check resolves, add the third guard branch, and show a retry screen on error.

**Files:**
- Create: `src/features/organizations/components/OrganizationGateError.tsx`
- Modify: `src/app/_layout.tsx` (`RootNavigator`)

**Interfaces:**
- Consumes: `useOrganizationsQuery` (`@/features/organizations/queries`), `OrganizationGateError`.
- Produces: end-to-end gating — signed-in users with 0 orgs see `(onboarding)`; with ≥1 org see `(protected)`.

- [ ] **Step 1: Create the error component `OrganizationGateError.tsx`**

```tsx
// src/features/organizations/components/OrganizationGateError.tsx
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";

/**
 * Shown when the post-login org-existence check fails (e.g. offline). We can't
 * safely decide onboarding-vs-app without it, so offer a retry instead of
 * routing blind.
 */
export function OrganizationGateError({ onRetry }: { onRetry: () => void }) {
  return (
    <SafeAreaView
      className="flex-1 bg-background"
      edges={["top", "bottom", "left", "right"]}
    >
      <View className="flex-1 items-center justify-center gap-4 px-6">
        <Text variant="h2" className="text-center">
          Something went wrong
        </Text>
        <Text tone="muted" className="text-center">
          We couldn&apos;t check your organizations. Check your connection and
          try again.
        </Text>
        <Button label="Try again" onPress={onRetry} />
      </View>
    </SafeAreaView>
  );
}
```

- [ ] **Step 2: Add imports to `src/app/_layout.tsx`**

In the `@/` import block (alongside the existing `@/features/auth` import), add:

```tsx
import { OrganizationGateError } from "@/features/organizations/components/OrganizationGateError";
import { useOrganizationsQuery } from "@/features/organizations/queries";
```

- [ ] **Step 3: Add the org query + splash-hold in `RootNavigator`**

In `RootNavigator`, replace this block:

```tsx
  const ready = status !== "loading" && hydrated;

  useEffect(() => {
    if (ready) {
      SplashScreen.hideAsync();
    }
  }, [ready]);

  // While restoring the session / theme, keep the splash screen visible.
  if (!ready) {
    return null;
  }

  const signedIn = status === "signedIn";
```

with:

```tsx
  const signedIn = status === "signedIn";
  // Only fetch once signed in; disabled while signed out (a disabled query still
  // reports `isPending`, hence the `!signedIn` guard on `ready` below).
  const orgQuery = useOrganizationsQuery({ enabled: signedIn });

  // Hold the splash until the session/theme are restored AND — when signed in —
  // the org-existence check has resolved, so onboarding never flashes before an
  // existing org is confirmed.
  const ready =
    status !== "loading" && hydrated && (!signedIn || !orgQuery.isPending);

  useEffect(() => {
    if (ready) {
      SplashScreen.hideAsync();
    }
  }, [ready]);

  // While restoring session/theme or checking orgs, keep the splash visible.
  if (!ready) {
    return null;
  }

  // The org check failed (e.g. offline). Don't route blind — offer a retry.
  if (signedIn && orgQuery.isError) {
    return <OrganizationGateError onRetry={() => orgQuery.refetch()} />;
  }

  const hasOrganization = (orgQuery.data?.count ?? 0) > 0;
```

Note: `signedIn` moved above the early return because the query hook and `ready` now depend on it. Hooks stay unconditional and in the same order.

- [ ] **Step 4: Replace the two guard branches with three**

Replace:

```tsx
        {/* Protected routes — only reachable while signed in. */}
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="(protected)" />
        </Stack.Protected>
```

with:

```tsx
        {/* Signed in but no organization yet — onboarding gate. */}
        <Stack.Protected guard={signedIn && !hasOrganization}>
          <Stack.Screen name="(onboarding)" />
        </Stack.Protected>

        {/* Signed in with an organization — the main app. */}
        <Stack.Protected guard={signedIn && hasOrganization}>
          <Stack.Screen name="(protected)" />
        </Stack.Protected>
```

- [ ] **Step 5: Type-check**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 6: Lint**

Run: `npm run lint`
Expected: no new errors/warnings.

- [ ] **Step 7: Manual verification — end-to-end (web + native)**

Run `npm run web` (and, if feasible, `npm run ios`). With the API running:

1. **New user, no org:** log in as a user with zero organizations. Expected: after the splash (no flash of the tab bar), you land on the create-org screen.
2. **Create → enter app:** fill the name, tap **Create organization**. Expected: brief pending state, then you're routed into the `(protected)` tabs (no manual nav). Re-opening the app keeps you in the app.
3. **Existing-org user:** log in as a user that already owns/belongs to an org. Expected: you skip the create screen and land straight in the tabs.
4. **Sign out from the gate:** on the create-org screen, tap **Sign out**. Expected: you return to the signed-out landing/login.
5. **Error/retry (optional):** stop the API (or go offline) and cold-start while signed in. Expected: the "Something went wrong" retry screen; tapping **Try again** after restoring the API proceeds.

- [ ] **Step 8: Commit**

```bash
git add "src/app/_layout.tsx" "src/features/organizations/components/OrganizationGateError.tsx"
git commit -m "$(cat <<'EOF'
feat: gate app entry on organization membership

RootNavigator now holds the splash for the post-login org check and adds
an onboarding branch: signed-in users with no organization see the
create-org screen; others enter the app. A retry screen covers a failed
check.

Co-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>
EOF
)"
```

---

## Self-Review (against the spec)

**Spec coverage:**
- New feature module `src/features/organizations/{types,schemas,api,queries,mutations}` → Tasks 1–2. ✅
- Gating logic in `_layout.tsx` (org query, splash hold, three guard branches, error state) → Task 5. ✅
- New `(onboarding)` route group + re-export → Task 4. ✅
- Themed screen (hero, subtitle, tip card + chips, required name, optional description, primary button disabled-until-valid, footer, sign-out) → Task 4. ✅
- Data flow (submit → create → invalidate → refetch → guard swaps, no imperative nav) → Tasks 2 + 5. ✅
- Error handling: gate network error → retry screen (Task 5); submit error via `getErrorMessage` (Task 4); invalid name blocks submit (Task 4 schema). ✅
- Don't send `default_expiration_warning_days`; use existing icon lib (`lucide-react-native`); define `Paginated<T>` (none existed) → Task 1. ✅
- **Deviation (documented):** spec's "reuse a shared pagination type if present" — the exploration confirmed none exists, so Task 1 defines one. Spec's testing note ("rely on type-checker + manual verification if no test harness") is realized as the tsc + lint + manual loop, since `package.json` has no test runner. New, spec-unanticipated work: Task 3 extends `TextInput` for multiline (the Description field can't render on the fixed-height component) — a targeted improvement to code being used, per the design's "improve as you go" allowance.

**Placeholder scan:** No TBD/TODO; every code step contains complete, copy-pasteable code.

**Type consistency:** `organizationKeys.all`/`.list()`, `Paginated<T>`, `CreateOrganizationRequest` (API) vs `CreateOrganizationInput` (form), `useOrganizationsQuery({ enabled })`, `hasOrganization = (data?.count ?? 0) > 0` — names/signatures match across tasks. Component props (`Button.label`, `TextInput.icon`, `Text.variant/tone`) match the shared components.
