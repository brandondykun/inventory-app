# Unit-type levels (frontend) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the unit-type picker in each create flow offer only types of the correct level (`top` for locations, `sub` for subdivisions), send the required `level` when creating a type inline, and fix API error messages so validation errors actually reach the user.

**Architecture:** `level` is threaded through the data layer as an *optional* filter, so `InventoryScreen` keeps fetching all types (its list mixes both levels) while the two create forms fetch one level each. Level is passed to the shared `UnitForm` as an explicit prop by each screen; inline type creation auto-inherits that level. Separately, `getErrorMessage` is taught to unwrap the `{ error: { detail } }` envelope every API error is wrapped in.

**Tech Stack:** Expo (SDK v56) / React Native, TypeScript, TanStack React Query, React Hook Form + Zod, NativeWind. Axios HTTP client.

**Spec:** `docs/superpowers/specs/2026-07-07-unit-type-levels-frontend-design.md`

## Global Constraints

- Level values are exactly the string literals `"top"` and `"sub"` — no other casing or values.
- **No automated test runner exists in this repo** (no jest/vitest/testing-library). Do NOT add one. Per-task verification is: `npx tsc --noEmit` (expect exit 0, no output) and `npm run lint` (expect no errors/warnings), plus the manual checks each task specifies.
- The build must type-check clean after **every** task's commit — tasks are ordered and bundled to preserve this.
- Follow existing feature-layer conventions: raw fetch in `api.ts`, hooks/keys in `queries.ts`, mutations in `mutations.ts`, wire types in `types.ts`.
- Commit messages use Conventional Commits prefixes (`feat`, `fix`, …). Do **not** add a `Co-Authored-By: Claude` trailer (repo/user preference).
- Contextual note copy in the create-type sheet, verbatim:
  - `top` → `"This type will be available for top-level locations."`
  - `sub` → `"This type will be available for subdivisions."`

---

### Task 1: Fix the API error-envelope parsing

Independent of the rest of the feature; do it first so the level-mismatch and
required-`unit_type` messages (and every other validation error) surface. Every
API error is wrapped by the backend as
`{ error: { status_code, detail: <original DRF detail> } }`, but the current
`getErrorMessage` reads a *top-level* `detail`/field and never reaches under
`.error.detail`, so it returns a generic `"Request failed (400)."` for all
validation errors.

**Files:**
- Modify: `src/lib/api-error.ts` (the `getErrorMessage` function, currently lines 22-51)

**Interfaces:**
- Consumes: nothing new.
- Produces: `getErrorMessage(error: unknown): string` — unchanged signature; now unwraps the envelope.

- [ ] **Step 1: Replace the response-body handling in `getErrorMessage`**

In `src/lib/api-error.ts`, the `isAxiosError(error)` branch currently reads (from
just after the `if (!error.response)` block to the `return \`Request failed…\``
line):

```ts
    const data = error.response.data;
    if (typeof data === "string") return data;

    if (data && typeof data === "object") {
      const record = data as Record<string, unknown>;
      if (typeof record.detail === "string") return record.detail;

      // Use the first field error we find.
      const first = Object.values(record)[0];
      if (Array.isArray(first) && typeof first[0] === "string") return first[0];
      if (typeof first === "string") return first;
    }

    return `Request failed (${error.response.status}).`;
```

Replace that block with:

```ts
    const raw = error.response.data;
    // Errors are wrapped in a `{ error: { status_code, detail } }` envelope;
    // unwrap to the original DRF detail. Fall back to the raw body defensively
    // in case a response ever isn't wrapped.
    const data =
      raw && typeof raw === "object" && "error" in raw
        ? (raw as { error?: { detail?: unknown } }).error?.detail
        : raw;

    if (typeof data === "string") return data;

    if (data && typeof data === "object") {
      const record = data as Record<string, unknown>;
      // 409/403 detail is `{ detail: "…" }`; validation is `{ field: ["…"] }`.
      if (typeof record.detail === "string") return record.detail;

      // Use the first field error we find.
      const first = Object.values(record)[0];
      if (Array.isArray(first) && typeof first[0] === "string") return first[0];
      if (typeof first === "string") return first;
    }

    return `Request failed (${error.response.status}).`;
```

Also update the doc comment above the function so it reflects the envelope —
change the shapes list to note the wrapper. Replace the comment block that
currently starts `* DRF returns errors in a few shapes:` through its closing
`*/`-adjacent lines with:

```ts
/**
 * Turn an unknown thrown value into a human-readable message.
 *
 * Errors are wrapped by the API in `{ error: { status_code, detail } }`, where
 * `detail` is the original DRF payload, one of:
 *   - `"…"`                                (a bare string)
 *   - `{ "detail": "…" }`                  (auth/permission/conflict)
 *   - `{ "field": ["msg", ...], ... }`     (serializer validation)
 *   - `{ "non_field_errors": ["…"] }`      (object-level validation)
 */
```

- [ ] **Step 2: Verify the extraction by tracing each shape**

There is no test runner, so verify by tracing the code against these inputs
(this is the acceptance check for the task):

| `error.response.data` | Expected return |
| --- | --- |
| `{ error: { status_code: 400, detail: { unit_type: ["A top-level unit must use a top-level unit type."] } } }` | `"A top-level unit must use a top-level unit type."` |
| `{ error: { status_code: 409, detail: { detail: "Cannot delete: …" } } }` | `"Cannot delete: …"` |
| `{ error: { status_code: 400, detail: { name: ["unit type with this name already exists."] } } }` | `"unit type with this name already exists."` |
| `{ detail: "legacy unwrapped" }` (no `error` key) | `"legacy unwrapped"` |

Confirm by reading the code that each row produces the expected string.

- [ ] **Step 3: Type-check and lint**

Run: `npx tsc --noEmit`
Expected: exit 0, no output.

Run: `npm run lint`
Expected: no errors or warnings.

- [ ] **Step 4: Commit**

```bash
git add src/lib/api-error.ts
git commit -m "fix: unwrap API error envelope so validation messages surface"
```

---

### Task 2: Add `level` to the unit-type data layer (optional filter)

Additive and backward-compatible: `UnitType` gains a response field, and the
fetch/query/key gain an *optional* `level`. Existing callers
(`InventoryScreen`, `UnitForm`) keep compiling unchanged because they call with
no level. This task does **not** touch `CreateUnitTypeRequest` (that would
break the create sheet until Task 3).

**Files:**
- Modify: `src/features/inventory/types.ts` (add `UnitLevel`; add `level` to `UnitType`)
- Modify: `src/features/inventory/api.ts:47-55` (`fetchUnitTypes`)
- Modify: `src/features/inventory/queries.ts` (key factory line 9-10; `useUnitTypesQuery` line 34-40)

**Interfaces:**
- Consumes: nothing new.
- Produces:
  - `type UnitLevel = "top" | "sub"` (exported from `types.ts`)
  - `UnitType` now has `level: UnitLevel`
  - `fetchUnitTypes(orgId: string, level?: UnitLevel): Promise<Paginated<UnitType>>`
  - `inventoryKeys.unitTypes(orgId: string, level?: UnitLevel)` → `readonly ["inventory","unit-types",string,string]` (level segment is `level ?? "all"`)
  - `useUnitTypesQuery(orgId: string | undefined, level?: UnitLevel)`

- [ ] **Step 1: Add `UnitLevel` and `level` to `types.ts`**

At the top of `src/features/inventory/types.ts`, above the `UnitType` interface,
add:

```ts
/** The two levels a unit type can occupy: top-level units vs. nested sub-units. */
export type UnitLevel = "top" | "sub";
```

Then add the field to `UnitType` (currently lines 7-11) so it reads:

```ts
export interface UnitType {
  id: string; // UUID
  name: string;
  description: string;
  level: UnitLevel; // whether this type is for top-level units or sub-units
}
```

- [ ] **Step 2: Add the optional `level` param to `fetchUnitTypes`**

In `src/features/inventory/api.ts`, update the import from `./types` to include
`UnitLevel`, then change `fetchUnitTypes` (lines 47-55) to:

```ts
export async function fetchUnitTypes(
  orgId: string,
  level?: UnitLevel,
): Promise<Paginated<UnitType>> {
  const { data } = await apiClient.get<Paginated<UnitType>>(
    `/api/organizations/${orgId}/unit-types/`,
    { params: { page_size: 100, ...(level ? { level } : {}) } },
  );
  return data;
}
```

The `import type { … } from "./types";` block at the top of `api.ts` must now
also list `UnitLevel`.

- [ ] **Step 3: Thread `level` through the query key and hook**

In `src/features/inventory/queries.ts`:

Add `UnitLevel` to the type import (the file imports from `./api` for functions;
add `import type { UnitLevel } from "./types";`).

Change the `unitTypes` key factory entry (lines 9-10) to:

```ts
  unitTypes: (orgId: string, level?: UnitLevel) =>
    [...inventoryKeys.all, "unit-types", orgId, level ?? "all"] as const,
```

Change `useUnitTypesQuery` (lines 34-40) to:

```ts
export function useUnitTypesQuery(
  orgId: string | undefined,
  level?: UnitLevel,
) {
  return useQuery({
    queryKey: inventoryKeys.unitTypes(orgId ?? "", level),
    queryFn: () => fetchUnitTypes(orgId as string, level),
    enabled: !!orgId,
  });
}
```

- [ ] **Step 4: Type-check and lint**

Run: `npx tsc --noEmit`
Expected: exit 0, no output. (Existing callers `InventoryScreen.useUnitTypesQuery(orgId)` and `UnitForm.useUnitTypesQuery(orgId)` still compile — `level` is optional.)

Run: `npm run lint`
Expected: no errors or warnings.

- [ ] **Step 5: Commit**

```bash
git add src/features/inventory/types.ts src/features/inventory/api.ts src/features/inventory/queries.ts
git commit -m "feat: support level-filtered unit-type fetching"
```

---

### Task 3: Level-scoped pickers and inline type creation

The coupled UI change. Making `CreateUnitTypeRequest.level` required forces every
payload constructor and the `UnitForm` → `CreateUnitTypeSheet` prop chain to be
updated together, so this is one task that leaves the build green at its commit.

**Files:**
- Modify: `src/features/inventory/types.ts` (`CreateUnitTypeRequest`)
- Modify: `src/features/inventory/mutations.ts` (`useCreateUnitTypeMutation` onSuccess, lines 46-65)
- Modify: `src/features/inventory/components/CreateUnitTypeSheet.tsx` (props + payload + note)
- Modify: `src/features/inventory/components/UnitForm.tsx` (props + query + sheet)
- Modify: `src/features/inventory/screens/CreateLocationScreen.tsx` (pass `level="top"`)
- Modify: `src/features/inventory/screens/CreateSubdivisionScreen.tsx` (pass `level="sub"`)

**Interfaces:**
- Consumes (from Task 2): `UnitLevel`, `UnitType.level`, `inventoryKeys.unitTypes(orgId, level?)`, `useUnitTypesQuery(orgId, level?)`.
- Produces:
  - `CreateUnitTypeRequest` now has required `level: UnitLevel`
  - `CreateUnitTypeSheetProps` gains `level: UnitLevel`
  - `UnitFormProps` gains `level: UnitLevel`

- [ ] **Step 1: Add required `level` to `CreateUnitTypeRequest`**

In `src/features/inventory/types.ts`, update `CreateUnitTypeRequest` (currently
lines 46-49) to:

```ts
export interface CreateUnitTypeRequest {
  name: string;
  description?: string;
  level: UnitLevel; // required by the API; set from the flow's context
}
```

- [ ] **Step 2: Target the level cache and invalidate all variants in the mutation**

In `src/features/inventory/mutations.ts`, replace the `onSuccess` body of
`useCreateUnitTypeMutation` (currently lines 51-63) with:

```ts
    onSuccess: (created) => {
      // Insert into the created type's level-specific list so the picker that
      // spawned this create shows and auto-selects it without a refetch.
      const levelKey = inventoryKeys.unitTypes(orgId ?? "", created.level);
      queryClient.setQueryData<Paginated<UnitType>>(levelKey, (prev) =>
        prev
          ? {
              ...prev,
              count: prev.count + 1,
              results: [...prev.results, created],
            }
          : prev,
      );
      // Prefix match reconciles every variant: the "top" and "sub" lists and
      // the "all" list the Inventory screen holds.
      queryClient.invalidateQueries({
        queryKey: [...inventoryKeys.all, "unit-types", orgId ?? ""],
      });
    },
```

(`created.level` is available because `UnitType` now carries `level`. The
`inventoryKeys` and `Paginated`/`UnitType` imports already exist in this file.)

- [ ] **Step 3: Add the `level` prop, payload field, and note to `CreateUnitTypeSheet`**

In `src/features/inventory/components/CreateUnitTypeSheet.tsx`:

Add `UnitLevel` to the `./types` import (the file already imports `UnitType`
from `../types`).

Add `level` to `CreateUnitTypeSheetProps` (after `orgId`):

```ts
export interface CreateUnitTypeSheetProps {
  ref?: Ref<CreateUnitTypeSheetRef>;
  orgId: string | undefined;
  /** Level the new type is created at — inherited from the flow's picker. */
  level: UnitLevel;
  onCreated: (unitType: UnitType) => void;
}
```

Destructure it in the component signature: `export function CreateUnitTypeSheet({ ref, orgId, level, onCreated }: CreateUnitTypeSheetProps) {`.

Include it in the mutation payload inside `submit` (currently the object passed
to `createMutation.mutate`):

```ts
      createMutation.mutate(
        {
          name: values.name.trim(),
          level,
          // Omit an empty description rather than sending "".
          ...(description ? { description } : {}),
        },
```

Replace the static subtitle line (currently `"Add a unit type specific to your
organization."` at ~line 107) with a level-aware note:

```tsx
            <Text variant="bodySmall" tone="muted">
              {level === "top"
                ? "This type will be available for top-level locations."
                : "This type will be available for subdivisions."}
            </Text>
```

- [ ] **Step 4: Add the `level` prop to `UnitForm` and forward it**

In `src/features/inventory/components/UnitForm.tsx`:

Add `import type { UnitLevel } from "../types";` (or extend an existing `../types`
import).

Add `level` to `UnitFormProps`:

```ts
export interface UnitFormProps {
  orgId: string | undefined;
  level: UnitLevel;
  introCopy: string;
  nameLabel: string;
  namePlaceholder: string;
  submitLabel: string;
  submitting: boolean;
  errorMessage?: string | null;
  onSubmit: (values: UnitFormValues) => void;
}
```

Destructure `level` in the component signature (add it alongside `orgId`).

Pass it to the query (line 52):

```ts
  const unitTypesQuery = useUnitTypesQuery(orgId, level);
```

Pass it to the sheet (the `<CreateUnitTypeSheet …>` near line 182):

```tsx
      <CreateUnitTypeSheet
        ref={unitTypeSheetRef}
        orgId={orgId}
        level={level}
        onCreated={handleUnitTypeCreated}
      />
```

- [ ] **Step 5: Pass the level from each screen**

In `src/features/inventory/screens/CreateLocationScreen.tsx`, add `level="top"`
to the `<UnitForm …>` (e.g. right after `orgId={orgId}`).

In `src/features/inventory/screens/CreateSubdivisionScreen.tsx`, add
`level="sub"` to the `<UnitForm …>`.

- [ ] **Step 6: Type-check and lint**

Run: `npx tsc --noEmit`
Expected: exit 0, no output. (Every `CreateUnitTypeRequest` is now built with a
`level`; `CreateUnitTypeSheet` and `UnitForm` receive their required `level`
props from callers.)

Run: `npm run lint`
Expected: no errors or warnings.

- [ ] **Step 7: Commit**

```bash
git add src/features/inventory/types.ts src/features/inventory/mutations.ts src/features/inventory/components/CreateUnitTypeSheet.tsx src/features/inventory/components/UnitForm.tsx src/features/inventory/screens/CreateLocationScreen.tsx src/features/inventory/screens/CreateSubdivisionScreen.tsx
git commit -m "feat: scope unit-type picker and inline create by level"
```

---

### Task 4: Manual verification in the running app

No automated tests exist, so verify the end-to-end behavior against a running
backend. If the app can't be run in this environment, hand this checklist to the
user.

**Files:** none (verification only).

- [ ] **Step 1: Start the app**

Run: `npm run web` (or `npm run ios`/`npm run android`).
Expected: app boots to the Inventory screen for an org with the seeded default
types.

- [ ] **Step 2: Verify the create-location picker shows only top types**

Navigate to create a location → open the unit-type picker.
Expected: only `top` types appear — by default Vehicle, Room, Storage room,
Storage cage. No Shelf/Drawer/Bin/Cabinet/Section.

- [ ] **Step 3: Verify the create-subdivision picker shows only sub types**

Open a location's detail → add a subdivision → open the unit-type picker.
Expected: only `sub` types appear — by default Shelf, Drawer, Bin, Cabinet,
Section.

- [ ] **Step 4: Verify inline create auto-inherits the level**

From the subdivision picker, tap "Create a new type", add e.g. "Locker".
Expected: the sheet subtitle reads "This type will be available for
subdivisions."; after saving, "Locker" appears in the picker and is
auto-selected; submitting creates the subdivision successfully.

- [ ] **Step 5: Verify error messages surface**

Attempt to create a unit type whose name duplicates an existing one.
Expected: the sheet shows the API's field message (e.g. a name-uniqueness
message), NOT "Request failed (400)."

- [ ] **Step 6: Verify the Inventory list still labels both levels**

Return to the Inventory screen.
Expected: both top-level locations and any nested sub-units in the list still
show their correct type names, and searching by a sub-unit's type name still
matches.

---

## Self-Review

**Spec coverage:**
- Types (`UnitLevel`, `UnitType.level`, `CreateUnitTypeRequest.level`) → Tasks 2 & 3. ✓
- Optional `level` filter through `fetchUnitTypes`/`useUnitTypesQuery`/key → Task 2. ✓
- `InventoryScreen` keeps fetching all types → Task 2 (unchanged caller). ✓
- `UnitForm` level prop + level-scoped query + sheet forwarding → Task 3. ✓
- Screens pass `top`/`sub` → Task 3. ✓
- Inline create auto-inherits level + note copy + level-specific cache insert + prefix invalidation → Task 3. ✓
- `getErrorMessage` envelope unwrap → Task 1. ✓
- Out-of-scope items (type management, unit editing, level badges) → not planned, as specified. ✓

**Placeholder scan:** No TBD/TODO; every code step shows complete code. ✓

**Type consistency:** `UnitLevel` defined in Task 2 and consumed in Tasks 2/3; `inventoryKeys.unitTypes(orgId, level?)` signature is identical in the key factory (Task 2), the hook (Task 2), and the mutation (Task 3, via `created.level` and the prefix key); `CreateUnitTypeRequest.level`, `CreateUnitTypeSheetProps.level`, and `UnitFormProps.level` all typed `UnitLevel`. ✓
