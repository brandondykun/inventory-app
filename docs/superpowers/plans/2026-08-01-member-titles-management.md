# Member Titles Management Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship a titles manager for an organization — any member can list and search the org's titles; admins can create (plan-gated), rename, and delete — reached from a new Titles row in the Organization screen's Plan usage section.

**Architecture:** Titles are an organizations-feature resource (`/api/organizations/{org_id}/titles/`), so the whole data layer lands in `src/features/organizations/` following the existing `api.ts → queries.ts → mutations.ts` layering. The UI mirrors `UnitTypesManagerScreen` (FlashList + sticky search + bottom sheets for create/edit with an in-sheet delete confirm). Adding `"titles"` to the `CountedResource` union is what wires the plan cap into the existing entitlement, gate, and plan-usage machinery.

**Tech Stack:** Expo Router, React Native, TanStack React Query, React Hook Form + Zod, NativeWind, FlashList, lucide-react-native.

**Design doc:** `docs/superpowers/specs/2026-08-01-member-titles-management-design.md`

## Global Constraints

- **Trailing slashes required** on every API path.
- **Org context** comes from `useActiveOrganization().orgId`; never send org in the body.
- **Web-safe:** no `Alert.alert` — this app ships to web. Confirms happen in-sheet.
- **Server state = React Query only.** Query keys are namespaced via `organizationKeys`.
- **Reads are open to any org member; writes are admin-only.** Use `usePermissions().canManageTitles()` for every write affordance. It denies while the role is loading — that is deliberate, do not "fix" it.
- **Only *create* is plan-gated.** The backend deliberately exempts update and delete from the `max_titles` cap so an over-limit org can still rename and prune. Never gate the edit sheet or the delete button.
- **Terminology:** the user-facing term is "title" (lowercase in prose, "Titles" as a screen/section label). Domain icons come from `@/components/icons`; generic UI glyphs (`Plus`, `Info`, `X`, `Trash2`) are imported from `lucide-react-native` directly at the call site, matching `UnitTypesManagerScreen`.
- **Commits:** Conventional Commits prefix (`feat:`/`test:`/`docs:`/…). **NO `Co-Authored-By: Claude` trailer.**
- **Verification commands:** `npm test` (Jest; tests live under a `__tests__/` dir and match `*.test.ts`), `npm run lint`, `npx tsc --noEmit`.
- **Existing reusables:** `getErrorMessage`/`getFieldErrors` (`@/lib/api-error`), `BottomSheet`/`BottomSheetRef` (`@/components/ui/BottomSheet`), `Button`, `Text`, `TextInput`, `Callout`, `useToast` (`@/components/ui/*`), `StickySearchBar`/`useSearchBarScrollFade` (`@/components/ui/StickySearchBar`), `usePullToRefresh` (`@/hooks/usePullToRefresh`), `useThemeColors`, `Paginated<T>` (`../types`), `useSubscriptionGate` (`../use-subscription-gate`).

## File map

| File | Responsibility |
| --- | --- |
| `src/features/organizations/types.ts` (modify) | `MemberTitle`, request types, `"titles"` in `CountedResource` |
| `src/features/organizations/subscription-gate-copy.ts` (modify) | upgrade-gate copy for `titles` |
| `src/app/subscription-gate.tsx` (modify) | accept `titles` as a route param |
| `src/features/organizations/schemas.ts` (modify) | `titleSchema` — the one form shape, shared by create + edit |
| `src/components/icons.ts` (modify) + `.ai/skills/nomenclature/SKILL.md` (modify) | `TitleIcon` + the canonical term |
| `src/features/organizations/api.ts` (modify) | four HTTP calls, no caching concerns |
| `src/features/organizations/queries.ts` (modify) | `titles` key + read hook |
| `src/features/organizations/mutations.ts` (modify) | writes + which caches each invalidates |
| `src/features/organizations/components/CreateTitleSheet.tsx` (create) | create form |
| `src/features/organizations/components/EditTitleSheet.tsx` (create) | rename form + delete confirm |
| `src/features/organizations/components/TitlePermissionsInfoSheet.tsx` (create) | the non-admin explanation |
| `src/features/organizations/screens/TitlesManagerScreen.tsx` (create) | list, search, and role-aware affordances |
| `src/app/(protected)/(tab2)/titles.tsx` (create) | route |
| `src/features/organizations/components/PlanUsageSection.tsx` (modify) | Titles row |
| `src/features/organizations/screens/OrganizationScreen.tsx` (modify) | navigate to `/titles` |

---

### Task 1: Types, gate copy, and the `titles` counted resource

Adding `"titles"` to `CountedResource` is the keystone: `Subscription.limits` / `Subscription.usage` are `Record`s keyed by that union, so this one edit makes `limits.titles` / `usage.titles` type-safe everywhere and turns three existing test fixtures into compile errors until they're updated. Do it all in this task so the tree never sits broken.

**Files:**
- Modify: `src/features/organizations/types.ts` (add `"titles"` to `CountedResource` at :61-66; add the new interfaces after `Organization`)
- Modify: `src/features/organizations/subscription-gate-copy.ts:11-35`
- Modify: `src/app/subscription-gate.tsx:18-24`
- Test: `src/features/organizations/__tests__/subscription-gate-copy.test.ts` (modify), `src/features/organizations/__tests__/entitlements.test.ts:14-30` (modify fixtures), `src/features/organizations/__tests__/plan-usage.test.ts:1-27` (modify fixture + add a case)

**Interfaces:**
- Consumes: nothing new.
- Produces:
  - `MemberTitle { id: string; name: string }`
  - `CreateMemberTitleRequest { name: string }`
  - `UpdateMemberTitleRequest { name?: string }`
  - `CountedResource` now includes `"titles"` (and therefore `LimitedResource` does too).
  - `resolveGateCopy("titles")` → `{ title: "Title limit reached", … }`

- [ ] **Step 1: Write the failing tests**

In `src/features/organizations/__tests__/subscription-gate-copy.test.ts`, add a case at the end of the `describe` block:

```ts
  it("returns default copy for titles", () => {
    const titles = resolveGateCopy("titles");
    expect(titles.title).toBe("Title limit reached");
    expect(titles.body).toContain("titles");
    expect(titles.upgradeLabel).toBe("Upgrade plan");
  });
```

In `src/features/organizations/__tests__/plan-usage.test.ts`, add `titles` to both fixture maps in `makeSub` (`limits`: `titles: 10`, `usage`: `titles: 4`) and add a case at the end of the `describe` block:

```ts
  it("reads the titles row like any other counted resource", () => {
    const row = usageRow(makeSub(), "titles");
    expect(row.used).toBe(4);
    expect(row.limit).toBe(10);
    expect(row.capLabel).toBe("10");
    expect(row.atLimit).toBe(false);
  });
```

In `src/features/organizations/__tests__/entitlements.test.ts`, add `titles: 5` to `DEFAULT_LIMITS` (:14-22) and `titles: 1` to `DEFAULT_USAGE` (:24-30).

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- subscription-gate-copy plan-usage`
Expected: FAIL — `resolveGateCopy("titles")` has no entry (`titles.title` is undefined), and `usageRow(…, "titles")` returns `undefined` for `used`.

- [ ] **Step 3: Implement the type + copy changes**

In `src/features/organizations/types.ts`, extend the union (keep the existing doc comment above it):

```ts
export type CountedResource =
  | "locations"
  | "items"
  | "members"
  | "titles"
  | "units_of_measure"
  | "unit_types";
```

Then add the title types after the `Organization` interface:

```ts
/**
 * An org-defined descriptive label a member can hold — "EMT", "Paramedic".
 * Purely descriptive: it carries no permissions and is unrelated to `OrgRole`.
 * Names are unique per-org, case-insensitively; the API enforces that.
 *
 * The list response carries every field, so there's no reason to retrieve one.
 */
export interface MemberTitle {
  id: string; // UUID
  name: string;
}

/** Request body for creating a title. */
export interface CreateMemberTitleRequest {
  name: string;
}

/** Request body for renaming a title (PATCH). `name` is the only writable field. */
export interface UpdateMemberTitleRequest {
  name?: string;
}
```

In `src/features/organizations/subscription-gate-copy.ts`, add to `DEFAULTS` after the `members` entry:

```ts
  titles: {
    title: "Title limit reached",
    body: "You've reached the number of titles your plan allows. Upgrade to add more.",
  },
```

In `src/app/subscription-gate.tsx`, add `"titles"` to `COUNTED_RESOURCES`:

```ts
const COUNTED_RESOURCES: CountedResource[] = [
  "locations",
  "items",
  "members",
  "titles",
  "units_of_measure",
  "unit_types",
];
```

This array is typed `CountedResource[]`, **not** a `Record`, so the compiler will not flag the omission — miss it and `isCountedResource("titles")` returns false, so the gate rejects the very param `guard("titles", …)` sends it.

- [ ] **Step 4: Run tests + typecheck to verify they pass**

Run: `npm test && npx tsc --noEmit`
Expected: all suites PASS, no type errors. (If `tsc` reports a missing `titles` key in a `Record<CountedResource, …>` or `Record<LimitedResource, …>`, that fixture was missed in Step 1 — add the key.)

- [ ] **Step 5: Commit**

```bash
git add src/features/organizations/types.ts src/features/organizations/subscription-gate-copy.ts src/app/subscription-gate.tsx src/features/organizations/__tests__
git commit -m "feat: make titles a plan-counted resource"
```

---

### Task 2: `titleSchema` form validation

**Files:**
- Modify: `src/features/organizations/schemas.ts`
- Test: `src/features/organizations/__tests__/title-schema.test.ts` (create)

**Interfaces:**
- Consumes: nothing from earlier tasks.
- Produces: `titleSchema` (Zod object) and `type TitleInput = { name: string }` — used by both sheets in Tasks 7 and 8.

- [ ] **Step 1: Write the failing test**

Create `src/features/organizations/__tests__/title-schema.test.ts`:

```ts
import { titleSchema } from "../schemas";

describe("titleSchema", () => {
  it("accepts a name and trims surrounding whitespace", () => {
    const result = titleSchema.safeParse({ name: "  EMT  " });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.name).toBe("EMT");
  });

  it("rejects a blank name with a usable message", () => {
    const result = titleSchema.safeParse({ name: "   " });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toBe("Name is required");
    }
  });

  it("rejects a name past the model's 100-char limit", () => {
    expect(titleSchema.safeParse({ name: "a".repeat(100) }).success).toBe(true);
    expect(titleSchema.safeParse({ name: "a".repeat(101) }).success).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- title-schema`
Expected: FAIL — `titleSchema` is not exported from `../schemas`.

- [ ] **Step 3: Implement the schema**

Append to `src/features/organizations/schemas.ts`:

```ts
/**
 * Create/rename a title. `name` is required and capped at the model's 100-char
 * limit; per-org uniqueness (case-insensitive) is the API's to enforce, and its
 * 400 is mapped back onto this field by the sheets.
 */
export const titleSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
});

export type TitleInput = z.infer<typeof titleSchema>;
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- title-schema`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add src/features/organizations/schemas.ts src/features/organizations/__tests__/title-schema.test.ts
git commit -m "feat: add the title form schema"
```

---

### Task 3: `TitleIcon` in the icon registry + nomenclature docs

Per the nomenclature skill's own rule, a new domain concept gets its term and its icon in the same change.

**Files:**
- Modify: `src/components/icons.ts:19-38` (import) and `:88-92` (org/plan block)
- Modify: `.ai/skills/nomenclature/SKILL.md` (terminology table + icon table)

**Interfaces:**
- Consumes: nothing.
- Produces: `TitleIcon: AppIcon` exported from `@/components/icons` — used in Tasks 7, 8, and 10.

- [ ] **Step 1: Add the registry entry**

In `src/components/icons.ts`, add `IdCard` to the lucide import (alphabetical — between `Folder`/`FolderPlus` group and `MapPin`), then add to the "Organization / plan management" block:

```ts
/** A title — an org-defined descriptive label a member can hold ("EMT"). */
export const TitleIcon: AppIcon = IdCard;
```

There is deliberately no `InfoIcon`: the registry maps *domain concepts*, while generic UI glyphs (`Plus`, `Info`, `X`) are imported from lucide at the call site, as `UnitTypesManagerScreen` already does.

- [ ] **Step 2: Document the concept**

In `.ai/skills/nomenclature/SKILL.md`, add a row to the **Terminology** table:

```markdown
| An org-defined descriptive label a member can hold | **title** | Lowercase in prose ("add a title"); "Titles" as a screen/section label. Purely descriptive — carries no permissions and is unrelated to a member's role. |
```

And a row to the **Icons** table, next to `MembersIcon`:

```markdown
| Title (member title) | `TitleIcon` | `IdCard` |
```

- [ ] **Step 3: Verify it compiles**

Run: `npx tsc --noEmit && npm run lint`
Expected: no errors. (There is nothing to unit-test — the registry is a set of aliases.)

- [ ] **Step 4: Commit**

```bash
git add src/components/icons.ts .ai/skills/nomenclature/SKILL.md
git commit -m "feat: add the title icon to the semantic registry"
```

---

### Task 4: API calls

**Files:**
- Modify: `src/features/organizations/api.ts` (append after `fetchAlertSummary`)

**Interfaces:**
- Consumes: `MemberTitle`, `CreateMemberTitleRequest`, `UpdateMemberTitleRequest` (Task 1); `apiClient`, `Paginated` (already imported/available in the file).
- Produces:
  - `fetchTitles(orgId: string, search?: string): Promise<Paginated<MemberTitle>>`
  - `createTitle(orgId: string, payload: CreateMemberTitleRequest): Promise<MemberTitle>`
  - `updateTitle(orgId: string, titleId: string, payload: UpdateMemberTitleRequest): Promise<MemberTitle>`
  - `deleteTitle(orgId: string, titleId: string): Promise<void>`

- [ ] **Step 1: Add the four calls**

Extend the type import at the top of `src/features/organizations/api.ts` with `CreateMemberTitleRequest`, `MemberTitle`, and `UpdateMemberTitleRequest` (keep the list alphabetical), then append:

```ts
/**
 * List an organization's titles (paginated, ordered by name). `search` is a
 * case-insensitive substring match on the name, sent only when non-empty.
 *
 * `page_size: 100` rather than paging: titles are plan-capped, so one page
 * covers every org — the same call shape as `fetchUnitTypes`.
 */
export async function fetchTitles(
  orgId: string,
  search = "",
): Promise<Paginated<MemberTitle>> {
  const { data } = await apiClient.get<Paginated<MemberTitle>>(
    `/api/organizations/${orgId}/titles/`,
    { params: { page_size: 100, ...(search ? { search } : {}) } },
  );
  return data;
}

/** Create a title (admin only). A duplicate name or the plan cap returns 400. */
export async function createTitle(
  orgId: string,
  payload: CreateMemberTitleRequest,
): Promise<MemberTitle> {
  const { data } = await apiClient.post<MemberTitle>(
    `/api/organizations/${orgId}/titles/`,
    payload,
  );
  return data;
}

/** Rename a title (admin only). PATCH — `name` is the only writable field. */
export async function updateTitle(
  orgId: string,
  titleId: string,
  payload: UpdateMemberTitleRequest,
): Promise<MemberTitle> {
  const { data } = await apiClient.patch<MemberTitle>(
    `/api/organizations/${orgId}/titles/${titleId}/`,
    payload,
  );
  return data;
}

/**
 * Delete a title (admin only). The M2M cascade removes it from every member who
 * held it, so — unlike unit types and units of measure — this never 409s on
 * references.
 */
export async function deleteTitle(
  orgId: string,
  titleId: string,
): Promise<void> {
  await apiClient.delete(`/api/organizations/${orgId}/titles/${titleId}/`);
}
```

- [ ] **Step 2: Verify it compiles**

Run: `npx tsc --noEmit && npm run lint`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/features/organizations/api.ts
git commit -m "feat: add the titles API calls"
```

---

### Task 5: Query key + read hook

**Files:**
- Modify: `src/features/organizations/queries.ts:10-19` (keys), and append the hook
- Test: `src/features/organizations/__tests__/organization-keys.test.ts` (create)

**Interfaces:**
- Consumes: `fetchTitles` (Task 4).
- Produces:
  - `organizationKeys.titles(orgId: string, search?: string)` → `readonly ["organizations", "titles", string, string]`
  - `useTitlesQuery(orgId: string | undefined, search?: string)` → `UseQueryResult<Paginated<MemberTitle>>`

- [ ] **Step 1: Write the failing test**

Create `src/features/organizations/__tests__/organization-keys.test.ts`:

```ts
import { organizationKeys } from "../queries";

describe("organizationKeys.titles", () => {
  it("defaults to an empty search term", () => {
    expect(organizationKeys.titles("org-1")).toEqual([
      "organizations",
      "titles",
      "org-1",
      "",
    ]);
  });

  it("includes the search term so each term caches independently", () => {
    expect(organizationKeys.titles("org-1", "emt")).not.toEqual(
      organizationKeys.titles("org-1", "para"),
    );
  });

  it("shares a prefix across search terms so one invalidation clears them all", () => {
    const prefix = ["organizations", "titles", "org-1"];
    expect(organizationKeys.titles("org-1", "emt").slice(0, 3)).toEqual(prefix);
    expect(organizationKeys.titles("org-1").slice(0, 3)).toEqual(prefix);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- organization-keys`
Expected: FAIL — `organizationKeys.titles` is not a function.

- [ ] **Step 3: Implement the key + hook**

In `src/features/organizations/queries.ts`, add to `organizationKeys` after `subscription`:

```ts
  titles: (orgId: string, search = "") =>
    [...organizationKeys.all, "titles", orgId, search] as const,
```

Add `fetchTitles` to the `./api` import, then append the hook:

```ts
/**
 * The active org's titles. `search` is part of the key so each term caches
 * apart, and every term shares the `["organizations", "titles", orgId]` prefix
 * that the write mutations invalidate. Idle until `orgId` is known, mirroring
 * the other org queries. Readable by any member — no role gate here; the write
 * affordances are gated in the UI instead.
 */
export function useTitlesQuery(orgId: string | undefined, search = "") {
  return useQuery({
    queryKey: organizationKeys.titles(orgId ?? "", search),
    queryFn: () => fetchTitles(orgId as string, search),
    enabled: !!orgId,
  });
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- organization-keys && npx tsc --noEmit`
Expected: PASS (3 tests), no type errors.

- [ ] **Step 5: Commit**

```bash
git add src/features/organizations/queries.ts src/features/organizations/__tests__/organization-keys.test.ts
git commit -m "feat: add the titles query and key"
```

---

### Task 6: Write mutations

**Files:**
- Modify: `src/features/organizations/mutations.ts` (append; extend the existing imports)

**Interfaces:**
- Consumes: `createTitle`/`updateTitle`/`deleteTitle` (Task 4), `organizationKeys` (Task 5), `CreateMemberTitleRequest`/`UpdateMemberTitleRequest` (Task 1).
- Produces:
  - `useCreateTitleMutation(orgId: string | undefined)` — `mutate(payload: CreateMemberTitleRequest)`
  - `useUpdateTitleMutation(orgId: string | undefined)` — `mutate({ id: string; payload: UpdateMemberTitleRequest })`
  - `useDeleteTitleMutation(orgId: string | undefined)` — `mutate(id: string)`

- [ ] **Step 1: Implement the three mutations**

Extend the imports in `src/features/organizations/mutations.ts` (`createTitle`, `deleteTitle`, `updateTitle` from `./api`; `CreateMemberTitleRequest`, `UpdateMemberTitleRequest` from `./types`), then append:

```ts
/**
 * Create a title. Invalidates every titles list **by prefix** — the search term
 * is part of the key, so a term-specific entry would leave other terms stale —
 * and the subscription, since a new title moves org-wide usage and the Plan
 * usage row would otherwise under-report.
 */
export function useCreateTitleMutation(orgId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateMemberTitleRequest) =>
      createTitle(orgId as string, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [...organizationKeys.all, "titles", orgId ?? ""],
      });
      queryClient.invalidateQueries({
        queryKey: organizationKeys.subscription(orgId ?? ""),
      });
    },
  });
}

/**
 * Rename a title (PATCH). Invalidates the titles lists only — a rename is
 * usage-neutral, so the subscription cache is left alone.
 */
export function useUpdateTitleMutation(orgId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: UpdateMemberTitleRequest;
    }) => updateTitle(orgId as string, id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [...organizationKeys.all, "titles", orgId ?? ""],
      });
    },
  });
}

/** Delete a title. Invalidates the titles lists and the subscription (usage drops). */
export function useDeleteTitleMutation(orgId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteTitle(orgId as string, id),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [...organizationKeys.all, "titles", orgId ?? ""],
      });
      queryClient.invalidateQueries({
        queryKey: organizationKeys.subscription(orgId ?? ""),
      });
    },
  });
}
```

- [ ] **Step 2: Verify it compiles and nothing regressed**

Run: `npx tsc --noEmit && npm run lint && npm test`
Expected: no errors, all suites PASS.

- [ ] **Step 3: Commit**

```bash
git add src/features/organizations/mutations.ts
git commit -m "feat: add the title write mutations"
```

---

### Task 7: `CreateTitleSheet`

**Files:**
- Create: `src/features/organizations/components/CreateTitleSheet.tsx`

**Interfaces:**
- Consumes: `useCreateTitleMutation` (Task 6), `titleSchema`/`TitleInput` (Task 2), `TitleIcon` (Task 3).
- Produces: `CreateTitleSheet` component + `CreateTitleSheetRef { present: () => void }` — used by the screen in Task 9.

- [ ] **Step 1: Write the component**

Create `src/features/organizations/components/CreateTitleSheet.tsx`:

```tsx
import { zodResolver } from "@hookform/resolvers/zod";
import { X } from "lucide-react-native";
import { useImperativeHandle, useRef, useState, type Ref } from "react";
import { Controller, useForm } from "react-hook-form";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { TitleIcon } from "@/components/icons";
import { BottomSheet, type BottomSheetRef } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Callout } from "@/components/ui/Callout";
import { Text } from "@/components/ui/Text";
import { TextInput } from "@/components/ui/TextInput";
import { useThemeColors } from "@/hooks/useThemeColors";
import { getErrorMessage, getFieldErrors } from "@/lib/api-error";

import { useCreateTitleMutation } from "../mutations";
import { titleSchema, type TitleInput } from "../schemas";

/** Imperative handle — present the sheet from the parent. */
export interface CreateTitleSheetRef {
  present: () => void;
}

export interface CreateTitleSheetProps {
  ref?: Ref<CreateTitleSheetRef>;
  orgId: string | undefined;
}

/**
 * Bottom sheet for adding a title. The list refreshes off the mutation's cache
 * invalidation, so there's no `onCreated` for the parent to thread.
 *
 * Errors render in-sheet (toasts don't render reliably over a bottom sheet): a
 * duplicate-name 400 maps back onto the field, and anything unmapped — the plan
 * cap, a 403, a network failure — shows above the button.
 */
export function CreateTitleSheet({ ref, orgId }: CreateTitleSheetProps) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const sheetRef = useRef<BottomSheetRef>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const createMutation = useCreateTitleMutation(orgId);

  const { control, handleSubmit, formState, reset, setError } =
    useForm<TitleInput>({
      resolver: zodResolver(titleSchema),
      defaultValues: { name: "" },
      mode: "onChange",
    });

  useImperativeHandle(ref, () => ({
    present: () => sheetRef.current?.present(),
  }));

  // Invoke handleSubmit from the event handler (not at render) so the closure
  // that reads the sheet ref isn't created during render.
  const submit = () => {
    handleSubmit((values) => {
      setSubmitError(null);
      createMutation.mutate(
        { name: values.name.trim() },
        {
          onSuccess: () => sheetRef.current?.dismiss(),
          onError: (error) => {
            const message = getFieldErrors(error).name;
            if (message) setError("name", { message });
            else setSubmitError(getErrorMessage(error));
          },
        },
      );
    })();
  };

  // Runs after the sheet is fully closed (manual close or post-success), so the
  // next open starts clean.
  const handleDismiss = () => {
    reset({ name: "" });
    createMutation.reset();
    setSubmitError(null);
  };

  return (
    <BottomSheet
      ref={sheetRef}
      // Scrollable so a tap anywhere in the sheet that isn't an input dismisses
      // the keyboard — the scroll view carries `keyboardShouldPersistTaps=
      // "handled"`, while a plain BottomSheetView can't blur a focused field.
      scrollable
      topInset={insets.top}
      stackBehavior="push"
      onDismiss={handleDismiss}
      keyboardBehavior="interactive"
      keyboardBlurBehavior="restore"
      android_keyboardInputMode="adjustResize"
    >
      <View className="gap-4">
        <View className="flex-row items-start justify-between gap-3">
          <View className="flex-1 gap-1">
            <Text variant="h3">Add title</Text>
            <Text variant="bodySmall" tone="muted">
              A label members can hold, like “EMT” or “Paramedic”.
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            hitSlop={8}
            onPress={() => sheetRef.current?.dismiss()}
            className="p-1 active:opacity-60"
          >
            <X size={22} color={colors.textMuted} />
          </Pressable>
        </View>

        <Controller
          control={control}
          name="name"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              bottomSheet
              label="Title name"
              icon={<TitleIcon size={18} color={colors.textMuted} />}
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={formState.errors.name?.message}
              placeholder="e.g. Paramedic"
              autoCapitalize="words"
              returnKeyType="done"
            />
          )}
        />

        <Callout>
          Titles are descriptive only — they don’t grant any permissions.
        </Callout>

        {submitError ? (
          <Text variant="bodySmall" tone="error">
            {submitError}
          </Text>
        ) : null}

        <Button
          label="Add title"
          onPress={submit}
          loading={createMutation.isPending}
          disabled={!formState.isValid || !orgId}
        />
      </View>
    </BottomSheet>
  );
}
```

- [ ] **Step 2: Verify it compiles**

Run: `npx tsc --noEmit && npm run lint`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/features/organizations/components/CreateTitleSheet.tsx
git commit -m "feat: add the create-title sheet"
```

---

### Task 8: `EditTitleSheet` (rename + delete confirm)

**Files:**
- Create: `src/features/organizations/components/EditTitleSheet.tsx`

**Interfaces:**
- Consumes: `useUpdateTitleMutation`/`useDeleteTitleMutation` (Task 6), `titleSchema`/`TitleInput` (Task 2), `MemberTitle` (Task 1), `TitleIcon` (Task 3).
- Produces: `EditTitleSheet` component + `EditTitleSheetRef { present: (title: MemberTitle) => void }` — used by the screen in Task 9.

- [ ] **Step 1: Write the component**

Create `src/features/organizations/components/EditTitleSheet.tsx`:

```tsx
import { zodResolver } from "@hookform/resolvers/zod";
import { Trash2, X } from "lucide-react-native";
import { useImperativeHandle, useRef, useState, type Ref } from "react";
import { Controller, useForm } from "react-hook-form";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { TitleIcon } from "@/components/icons";
import { BottomSheet, type BottomSheetRef } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { TextInput } from "@/components/ui/TextInput";
import { useToast } from "@/components/ui/Toast";
import { useThemeColors } from "@/hooks/useThemeColors";
import { getErrorMessage, getFieldErrors } from "@/lib/api-error";

import { useDeleteTitleMutation, useUpdateTitleMutation } from "../mutations";
import { titleSchema, type TitleInput } from "../schemas";
import type { MemberTitle } from "../types";

export interface EditTitleSheetRef {
  present: (title: MemberTitle) => void;
}

export interface EditTitleSheetProps {
  ref?: Ref<EditTitleSheetRef>;
  orgId: string | undefined;
}

/**
 * Edit a title inline: rename it, or delete it via a Delete button that swaps
 * the sheet content in place to a confirm step (Cancel / Delete). Web-safe: no
 * `Alert.alert`.
 *
 * Neither action is plan-gated — the backend deliberately exempts update and
 * delete from the title cap so an over-limit org can still rename and prune.
 */
export function EditTitleSheet({ ref, orgId }: EditTitleSheetProps) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const sheetRef = useRef<BottomSheetRef>(null);
  const [title, setTitle] = useState<MemberTitle | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const updateMutation = useUpdateTitleMutation(orgId);
  const deleteMutation = useDeleteTitleMutation(orgId);

  const { control, handleSubmit, formState, reset, setError } =
    useForm<TitleInput>({
      resolver: zodResolver(titleSchema),
      defaultValues: { name: "" },
      mode: "onChange",
    });

  useImperativeHandle(ref, () => ({
    present: (next: MemberTitle) => {
      setTitle(next);
      setConfirming(false);
      setSubmitError(null);
      setDeleteError(null);
      updateMutation.reset();
      deleteMutation.reset();
      reset({ name: next.name });
      sheetRef.current?.present();
    },
  }));

  const submit = () => {
    handleSubmit((values) => {
      if (!title) return;
      setSubmitError(null);
      updateMutation.mutate(
        { id: title.id, payload: { name: values.name.trim() } },
        {
          onSuccess: () => {
            sheetRef.current?.dismiss();
            toast.show({ variant: "success", message: "Saved", size: "micro" });
          },
          onError: (error) => {
            const message = getFieldErrors(error).name;
            if (message) setError("name", { message });
            else setSubmitError(getErrorMessage(error));
          },
        },
      );
    })();
  };

  const onConfirmDelete = () => {
    if (!title) return;
    setDeleteError(null);
    deleteMutation.mutate(title.id, {
      onSuccess: () => {
        sheetRef.current?.dismiss();
        toast.show({ variant: "success", message: "Deleted", size: "micro" });
      },
      onError: (error) => setDeleteError(getErrorMessage(error)),
    });
  };

  return (
    <BottomSheet
      ref={sheetRef}
      scrollable
      topInset={insets.top}
      stackBehavior="push"
      keyboardBehavior="interactive"
      keyboardBlurBehavior="restore"
      android_keyboardInputMode="adjustResize"
    >
      {confirming ? (
        <View className="gap-4">
          <Text variant="title" className="font-semibold">
            Delete this title?
          </Text>
          <Text tone="muted">
            It will be removed from every member who holds it. This can’t be
            undone.
          </Text>
          {deleteError ? (
            <Text variant="bodySmall" tone="error">
              {deleteError}
            </Text>
          ) : null}
          <View className="flex-row gap-3">
            <View className="flex-1">
              <Button
                label="Cancel"
                variant="tonal"
                onPress={() => setConfirming(false)}
                disabled={deleteMutation.isPending}
              />
            </View>
            <View className="flex-1">
              <Button
                label="Delete"
                variant="danger"
                onPress={onConfirmDelete}
                loading={deleteMutation.isPending}
              />
            </View>
          </View>
        </View>
      ) : (
        <View className="gap-4">
          <View className="flex-row items-start justify-between gap-3">
            <View className="flex-1 gap-1">
              <Text variant="h3">Edit title</Text>
              <Text variant="bodySmall" tone="muted">
                Rename it, or delete it entirely.
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              hitSlop={8}
              onPress={() => sheetRef.current?.dismiss()}
              className="p-1 active:opacity-60"
            >
              <X size={22} color={colors.textMuted} />
            </Pressable>
          </View>

          <Controller
            control={control}
            name="name"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                bottomSheet
                label="Title name"
                icon={<TitleIcon size={18} color={colors.textMuted} />}
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={formState.errors.name?.message}
                placeholder="e.g. Paramedic"
                autoCapitalize="words"
                returnKeyType="done"
              />
            )}
          />

          {submitError ? (
            <Text variant="bodySmall" tone="error">
              {submitError}
            </Text>
          ) : null}

          <Button
            label="Save changes"
            onPress={submit}
            loading={updateMutation.isPending}
            disabled={!formState.isValid || !orgId}
          />

          <Button
            label="Delete title"
            variant="danger"
            icon={<Trash2 size={18} color={colors.error} />}
            onPress={() => {
              setDeleteError(null);
              setConfirming(true);
            }}
          />
        </View>
      )}
    </BottomSheet>
  );
}
```

- [ ] **Step 2: Verify it compiles**

Run: `npx tsc --noEmit && npm run lint`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/features/organizations/components/EditTitleSheet.tsx
git commit -m "feat: add the edit-title sheet with a delete confirm"
```

---

### Task 9: `TitlesManagerScreen`, the info sheet, and the route

The info sheet exists only for this screen, so it ships with it.

**Files:**
- Create: `src/features/organizations/components/TitlePermissionsInfoSheet.tsx`
- Create: `src/features/organizations/screens/TitlesManagerScreen.tsx`
- Create: `src/app/(protected)/(tab2)/titles.tsx`

**Interfaces:**
- Consumes: `useTitlesQuery` (Task 5), `CreateTitleSheet`/`CreateTitleSheetRef` (Task 7), `EditTitleSheet`/`EditTitleSheetRef` (Task 8), `TitleIcon` (Task 3), `MemberTitle` (Task 1), plus the existing `useActiveOrganization`, `usePermissions`, `useSubscriptionGate`.
- Produces: `TitlesManagerScreen` (no props) and the `/titles` route that Task 10 navigates to.

- [ ] **Step 1: Write the info sheet**

Create `src/features/organizations/components/TitlePermissionsInfoSheet.tsx`:

```tsx
import { X } from "lucide-react-native";
import { useImperativeHandle, useRef, type Ref } from "react";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BottomSheet, type BottomSheetRef } from "@/components/ui/BottomSheet";
import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/hooks/useThemeColors";

export interface TitlePermissionsInfoSheetRef {
  present: () => void;
}

export interface TitlePermissionsInfoSheetProps {
  ref?: Ref<TitlePermissionsInfoSheetRef>;
}

/**
 * Explains to a non-admin why the titles list is read-only for them. Shown from
 * the manager's header, where an admin sees the add (+) button instead — a
 * silently absent button reads as a bug, an explanation reads as a rule.
 */
export function TitlePermissionsInfoSheet({
  ref,
}: TitlePermissionsInfoSheetProps) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const sheetRef = useRef<BottomSheetRef>(null);

  useImperativeHandle(ref, () => ({
    present: () => sheetRef.current?.present(),
  }));

  return (
    <BottomSheet ref={sheetRef} topInset={insets.top}>
      <View className="gap-4">
        <View className="flex-row items-start justify-between gap-3">
          <Text variant="h3" className="flex-1">
            Titles are managed by admins
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            hitSlop={8}
            onPress={() => sheetRef.current?.dismiss()}
            className="p-1 active:opacity-60"
          >
            <X size={22} color={colors.textMuted} />
          </Pressable>
        </View>
        <Text tone="muted">
          Only an organization admin can add, edit, or delete titles. You can
          view and search your organization’s titles here.
        </Text>
      </View>
    </BottomSheet>
  );
}
```

- [ ] **Step 2: Write the screen**

Create `src/features/organizations/screens/TitlesManagerScreen.tsx`:

```tsx
import { FlashList } from "@shopify/flash-list";
import { Stack } from "expo-router";
import { Info, Plus } from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { TitleIcon } from "@/components/icons";
import { Button } from "@/components/ui/Button";
import {
  StickySearchBar,
  useSearchBarScrollFade,
} from "@/components/ui/StickySearchBar";
import { Text } from "@/components/ui/Text";
import { usePullToRefresh } from "@/hooks/usePullToRefresh";
import { useThemeColors } from "@/hooks/useThemeColors";
import { getErrorMessage } from "@/lib/api-error";

import {
  CreateTitleSheet,
  type CreateTitleSheetRef,
} from "../components/CreateTitleSheet";
import {
  EditTitleSheet,
  type EditTitleSheetRef,
} from "../components/EditTitleSheet";
import {
  TitlePermissionsInfoSheet,
  type TitlePermissionsInfoSheetRef,
} from "../components/TitlePermissionsInfoSheet";
import { useActiveOrganization, usePermissions } from "../hooks";
import { useTitlesQuery } from "../queries";
import type { MemberTitle } from "../types";
import { useSubscriptionGate } from "../use-subscription-gate";

/** Full-width hairline between rows. */
function TitleRowSeparator() {
  return <View className="h-px bg-border" />;
}

/**
 * List header: the result count. The search field sits outside the list in a
 * StickySearchBar. Defined at module scope and passed as an ELEMENT so it
 * doesn't remount per render.
 */
function TitleListHeader({ count }: { count: number | undefined }) {
  if (count === undefined) return null;
  return (
    <View className="px-4 py-3">
      <Text variant="caption" tone="muted">
        {count} {count === 1 ? "title" : "titles"}
      </Text>
    </View>
  );
}

/**
 * One title row. Without `onPress` (a non-admin) it renders as plain text
 * rather than a dead Pressable, so there's no press feedback promising an
 * editor that won't open.
 */
function TitleRow({
  title,
  onPress,
}: {
  title: MemberTitle;
  onPress?: () => void;
}) {
  if (!onPress) {
    return (
      <View className="px-4 py-3">
        <Text numberOfLines={1}>{title.name}</Text>
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="px-4 py-3 active:opacity-60"
    >
      <Text numberOfLines={1}>{title.name}</Text>
    </Pressable>
  );
}

/**
 * Searchable manager for the org's titles. Reading is open to any member, so
 * this screen renders for everyone; create/edit/delete are admin-only and gated
 * on `canManageTitles()`, with non-admins getting an explanatory info sheet
 * where the add button would be.
 */
export function TitlesManagerScreen() {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const { orgId } = useActiveOrganization();
  const { canManageTitles, isPending: rolePending } = usePermissions();
  const { guard } = useSubscriptionGate();
  const canManage = canManageTitles();

  const createSheetRef = useRef<CreateTitleSheetRef>(null);
  const editSheetRef = useRef<EditTitleSheetRef>(null);
  const infoSheetRef = useRef<TitlePermissionsInfoSheetRef>(null);

  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const { scrollY, listScrollProps } = useSearchBarScrollFade();

  const titlesQuery = useTitlesQuery(orgId, debounced);
  const refreshProps = usePullToRefresh(() => titlesQuery.refetch());
  const titles = useMemo(
    () => titlesQuery.data?.results ?? [],
    [titlesQuery.data],
  );
  const totalCount = titlesQuery.data?.count ?? titles.length;

  // Only create is plan-gated: the API deliberately lets an over-limit org
  // rename and prune, so the edit sheet stays ungated.
  const openCreate = () =>
    guard("titles", () => createSheetRef.current?.present());

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen
        options={{
          title: "Titles",
          // While the role is still resolving, `canManageTitles()` denies by
          // default and this renders nothing — the deliberate deny-while-unknown
          // convention from `permissions.ts`. Showing a control and yanking it
          // away reads as a bug; showing it a beat late reads as loading.
          headerRight: () =>
            rolePending ? null : (
              <View className="flex-row items-center gap-4 px-2">
                {canManage ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Add title"
                    hitSlop={8}
                    onPress={openCreate}
                    className="p-1 active:opacity-60"
                  >
                    <Plus size={24} color={colors.primary} />
                  </Pressable>
                ) : (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Who can manage titles"
                    hitSlop={8}
                    onPress={() => infoSheetRef.current?.present()}
                    className="p-1 active:opacity-60"
                  >
                    <Info size={22} color={colors.textMuted} />
                  </Pressable>
                )}
              </View>
            ),
        }}
      />

      <View className="w-full max-w-2xl flex-1 self-center">
        <StickySearchBar
          value={search}
          onChangeText={setSearch}
          placeholder="Search titles"
          scrollY={scrollY}
        />
        <FlashList
          data={titles}
          keyExtractor={(title) => title.id}
          renderItem={({ item }) => (
            <TitleRow
              title={item}
              onPress={
                canManage ? () => editSheetRef.current?.present(item) : undefined
              }
            />
          )}
          ItemSeparatorComponent={TitleRowSeparator}
          ListHeaderComponent={
            <TitleListHeader
              count={titles.length > 0 ? totalCount : undefined}
            />
          }
          ListEmptyComponent={
            titlesQuery.isPending && !!orgId ? (
              <View className="items-center py-12">
                <ActivityIndicator color={colors.primary} />
              </View>
            ) : titlesQuery.isError ? (
              <View className="items-center gap-3 py-12">
                <Text tone="muted" className="text-center">
                  {getErrorMessage(titlesQuery.error)}
                </Text>
                <Button
                  label="Try again"
                  variant="secondary"
                  onPress={() => titlesQuery.refetch()}
                />
              </View>
            ) : (
              <View className="items-center gap-1 py-12">
                <TitleIcon size={28} color={colors.textMuted} />
                <Text tone="muted" className="text-center">
                  {debounced
                    ? "No titles match your search."
                    : canManage
                      ? "No titles yet — tap + to add your first."
                      : "No titles yet."}
                </Text>
              </View>
            )
          }
          contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          {...refreshProps}
          {...listScrollProps}
          // Top-anchored list. Creating a title inserts it and the refetch
          // re-sorts; FlashList's default maintainVisibleContentPosition would
          // keep the old top row anchored and scroll the search header
          // off-screen. Disable it so the list stays pinned to the top.
          maintainVisibleContentPosition={{ disabled: true }}
        />
      </View>

      <CreateTitleSheet ref={createSheetRef} orgId={orgId} />
      <EditTitleSheet ref={editSheetRef} orgId={orgId} />
      <TitlePermissionsInfoSheet ref={infoSheetRef} />
    </View>
  );
}
```

- [ ] **Step 3: Write the route**

Create `src/app/(protected)/(tab2)/titles.tsx`:

```tsx
import { TitlesManagerScreen } from "@/features/organizations/screens/TitlesManagerScreen";

export default function TitlesRoute() {
  return <TitlesManagerScreen />;
}
```

- [ ] **Step 4: Verify it compiles**

Run: `npx tsc --noEmit && npm run lint`
Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add src/features/organizations/screens/TitlesManagerScreen.tsx src/features/organizations/components/TitlePermissionsInfoSheet.tsx "src/app/(protected)/(tab2)/titles.tsx"
git commit -m "feat: add the titles manager screen"
```

---

### Task 10: Titles row on the Organization screen

**Files:**
- Modify: `src/features/organizations/components/PlanUsageSection.tsx:18-58`
- Modify: `src/features/organizations/screens/OrganizationScreen.tsx:101-107`

**Interfaces:**
- Consumes: `TitleIcon` (Task 3), the `"titles"` resource (Task 1), the `/titles` route (Task 9).
- Produces: nothing downstream — this is the last task.

- [ ] **Step 1: Add the row to `PlanUsageSection`**

In `src/features/organizations/components/PlanUsageSection.tsx`: add `TitleIcon` to the `@/components/icons` import, add `onManageTitles: () => void;` to `PlanUsageSectionProps` (after `onManageMembers`), destructure it in the component signature, and add the row config **second**, right after `members`:

```ts
  { key: "titles", resource: "titles", label: "Titles", subtitle: "Tap to manage", Icon: TitleIcon },
```

Then add it to `onPressByKey`:

```ts
    titles: onManageTitles,
```

Nothing else changes: the row's `used / cap`, the `∞` label, and the at-limit warning tone all come from `usageRow(subscription, "titles")`, which works the moment `"titles"` is a `CountedResource`.

- [ ] **Step 2: Wire the navigation**

In `src/features/organizations/screens/OrganizationScreen.tsx`, add the prop to `<PlanUsageSection>` (after `onManageMembers`):

```tsx
            onManageTitles={() => router.push("/titles")}
```

- [ ] **Step 3: Verify the whole tree**

Run: `npm test && npx tsc --noEmit && npm run lint`
Expected: all suites PASS, no type errors, no lint errors.

- [ ] **Step 4: Manually verify on web**

Run: `npm run web`, then:
1. Organization tab → the Plan usage section shows a **Titles** row, second, with `used / cap`.
2. Tap it → the Titles screen opens with the org's titles and a working search.
3. As an admin: `+` opens the create sheet; adding a title updates both the list **and** the Plan usage count. Tapping a row opens the edit sheet; rename and delete both work, and delete drops the Plan usage count.
4. Duplicate name → the error appears under the name field, not as a generic banner.

(Role-dependent paths — the non-admin info sheet and read-only rows — are part of the user's manual E2E pass, which needs a second account.)

- [ ] **Step 5: Commit**

```bash
git add src/features/organizations/components/PlanUsageSection.tsx src/features/organizations/screens/OrganizationScreen.tsx
git commit -m "feat: link titles from the organization plan usage"
```

---

## Verification summary

| Command | When |
| --- | --- |
| `npm test` | after every task with a test (1, 2, 5); full run at 6 and 10 |
| `npx tsc --noEmit` | after every task — the `CountedResource` change makes the compiler the primary safety net |
| `npm run lint` | after every task that adds a file |
| `npm run web` | Task 10, manual pass |

## Out of scope (do not build)

- Assigning titles to members (`PUT …/members/{user_id}/titles/`) — deferred until the members screen exists.
- Pagination UI — `page_size: 100` covers every plan-capped org.
- A retrieve-one call — the list response carries every field.
- Member counts per title — the API doesn't return them.
