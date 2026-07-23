# Delete Location from LocationDetailScreen — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a header overflow menu to `LocationDetailScreen` that opens a bottom sheet with a two-step, cascade-aware confirm to permanently delete the location (`InventoryUnit`).

**Architecture:** Frontend-only. A new `deleteInventoryUnit` API call + `useDeleteInventoryUnitMutation` hit the existing DRF `DELETE /units/{id}/` endpoint (unconditional cascade). A self-contained `LocationActionsSheet` component owns the mutation and presents a two-step (menu → in-place confirm) UI via the themed `BottomSheet`. The screen adds a `headerRight` kebab button that presents the sheet and navigates back on success.

**Tech Stack:** Expo Router, React Native, TanStack React Query, `@gorhom/bottom-sheet` (via `@/components/ui/BottomSheet`), lucide-react-native, NativeWind.

## Global Constraints

- **Backend:** none. The `DELETE /api/organizations/{orgId}/units/{unitId}/` endpoint already exists and cascades; do not touch `../api`.
- **No `Alert.alert`:** confirms must be in-UI (web-safe), per repo convention (see `EditItemScreen.tsx`).
- **Color tokens only:** apply color via `useThemeColors()` (destructive = `colors.error`) or semantic Tailwind classes (`text-error`, `bg-error-soft`). The Button `danger` variant already maps to these.
- **Icons centralized:** header/menu icons come from `@/components/icons`.
- **Testing convention:** this repo unit-tests **pure functions only** (`src/features/inventory/__tests__/*.test.ts` — payload builders, schemas, status helpers). There are no api/mutation/component tests, and the maintainer does manual E2E. Do **not** introduce a react-query or RN component test harness. Per-task verification is `npx tsc --noEmit` + `npm run lint`, plus a manual-check note. The one pure-logic unit that warrants a jest test (the cascade copy) is covered in Task 4.
- **Cascade copy (verbatim, used in Task 4 and Task 5):**
  > **This can't be undone.** Deleting this location also permanently deletes everything inside it: all sub-locations, current stock on hand, count history and submissions, its par template and par lines, and any alerts. Catalog items themselves are not deleted.

---

## File Structure

- `src/features/inventory/api.ts` — **Modify.** Add `deleteInventoryUnit`.
- `src/features/inventory/mutations.ts` — **Modify.** Add `useDeleteInventoryUnitMutation`.
- `src/components/icons.ts` — **Modify.** Add `OverflowMenuIcon` (and use `Trash2` for the delete row — imported directly in the sheet, matching how other components import lucide icons directly).
- `src/features/inventory/location-delete-copy.ts` — **Create.** The cascade warning string as an exported const, so it is unit-testable and reused.
- `src/features/inventory/__tests__/location-delete-copy.test.ts` — **Create.** Asserts the copy's key promises.
- `src/features/inventory/components/LocationActionsSheet.tsx` — **Create.** The two-step actions/confirm sheet.
- `src/features/inventory/screens/LocationDetailScreen.tsx` — **Modify.** Header button + sheet wiring.

---

## Task 1: `deleteInventoryUnit` API function

**Files:**
- Modify: `src/features/inventory/api.ts` (add after `deleteItem`, ~line 179)

**Interfaces:**
- Consumes: `apiClient` (already imported at top of `api.ts`).
- Produces: `deleteInventoryUnit(orgId: string, unitId: string): Promise<void>`

- [ ] **Step 1: Add the function**

Add directly below the existing `deleteItem` function:

```ts
/**
 * Delete an inventory unit ("location" or subdivision) (DELETE → 204). The
 * server cascades: all descendant sub-units, this unit's par template and par
 * lines, stock lots, adjustments, count submissions, and alerts are removed.
 * Catalog items themselves are not deleted.
 */
export async function deleteInventoryUnit(
  orgId: string,
  unitId: string,
): Promise<void> {
  await apiClient.delete(`/api/organizations/${orgId}/units/${unitId}/`);
}
```

- [ ] **Step 2: Typecheck**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/features/inventory/api.ts
git commit -m "feat: add deleteInventoryUnit API call"
```

---

## Task 2: `useDeleteInventoryUnitMutation`

**Files:**
- Modify: `src/features/inventory/mutations.ts` (add a new exported hook; extend the existing `./api` import to include `deleteInventoryUnit`)

**Interfaces:**
- Consumes: `deleteInventoryUnit` (Task 1); `inventoryKeys.units`, `inventoryKeys.overview` (from `./queries`); `organizationKeys.subscription` (already imported in this file).
- Produces: `useDeleteInventoryUnitMutation(orgId: string | undefined)` → a mutation whose `mutate` variable is `{ unitId: string; parent: string | null }`.

- [ ] **Step 1: Extend the api import**

In the existing `import { ... } from "./api";` block, add `deleteInventoryUnit` (keep alphabetical order — it goes right before `deleteItem`):

```ts
  createUnitType,
  deleteInventoryUnit,
  deleteItem,
  deleteParLine,
```

- [ ] **Step 2: Add the mutation hook**

Add near the other unit mutations (e.g. below `useCreateInventoryUnitMutation`):

```ts
/**
 * Delete an inventory unit ("location" or subdivision). The server cascades the
 * delete (sub-units, par template/lines, stock, adjustments, submissions,
 * alerts). On success, refresh the list; if the unit had a parent, refresh that
 * parent's detail (its child cards + subtree counts change). A deleted
 * top-level location moves org-wide usage, so refetch the entitlements gate —
 * mirroring `useCreateInventoryUnitMutation`. Idle until an org id is known.
 */
export function useDeleteInventoryUnitMutation(orgId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ unitId }: { unitId: string; parent: string | null }) =>
      deleteInventoryUnit(orgId as string, unitId),
    onSuccess: (_data, { parent }) => {
      queryClient.invalidateQueries({
        queryKey: inventoryKeys.units(orgId ?? ""),
      });
      if (parent) {
        queryClient.invalidateQueries({
          queryKey: inventoryKeys.overview(orgId ?? "", parent),
        });
      } else {
        queryClient.invalidateQueries({
          queryKey: organizationKeys.subscription(orgId ?? ""),
        });
      }
    },
  });
}
```

- [ ] **Step 3: Typecheck**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add src/features/inventory/mutations.ts
git commit -m "feat: add useDeleteInventoryUnitMutation"
```

---

## Task 3: `OverflowMenuIcon`

**Files:**
- Modify: `src/components/icons.ts`

**Interfaces:**
- Produces: `OverflowMenuIcon: AppIcon`

- [ ] **Step 1: Add the lucide import**

In the `import { ... } from "lucide-react-native";` block (alphabetical), add `MoreVertical` (between `MapPin` and `NotebookText`):

```ts
  MapPin,
  MoreVertical,
  NotebookText,
```

- [ ] **Step 2: Export the icon**

Add near the other header/nav icons (e.g. below `LocationIcon`):

```ts
/** Header overflow ("kebab") menu — opens a screen's actions sheet. */
export const OverflowMenuIcon: AppIcon = MoreVertical;
```

- [ ] **Step 3: Typecheck**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add src/components/icons.ts
git commit -m "feat: add OverflowMenuIcon"
```

---

## Task 4: Cascade warning copy (extracted + tested)

**Files:**
- Create: `src/features/inventory/location-delete-copy.ts`
- Test: `src/features/inventory/__tests__/location-delete-copy.test.ts`

**Interfaces:**
- Produces: `LOCATION_DELETE_WARNING: string`

- [ ] **Step 1: Write the failing test**

Create `src/features/inventory/__tests__/location-delete-copy.test.ts`:

```ts
import { LOCATION_DELETE_WARNING } from "../location-delete-copy";

describe("LOCATION_DELETE_WARNING", () => {
  it("states the delete is permanent / irreversible", () => {
    expect(LOCATION_DELETE_WARNING).toMatch(/can't be undone/i);
  });

  it("names the cascaded resources", () => {
    for (const term of [
      /sub-locations/i,
      /stock/i,
      /submissions/i,
      /par/i,
      /alerts/i,
    ]) {
      expect(LOCATION_DELETE_WARNING).toMatch(term);
    }
  });

  it("clarifies catalog items are preserved", () => {
    expect(LOCATION_DELETE_WARNING).toMatch(/items.*not.*deleted/i);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx jest src/features/inventory/__tests__/location-delete-copy.test.ts`
Expected: FAIL — cannot find module `../location-delete-copy`.

- [ ] **Step 3: Create the copy module**

Create `src/features/inventory/location-delete-copy.ts`:

```ts
/**
 * Warning shown in the delete-confirm step of the location actions sheet.
 * Enumerates the server-side cascade (see the InventoryUnit `on_delete=CASCADE`
 * graph in ../api) so the user understands the blast radius before confirming.
 * Extracted here so it is unit-testable and single-sourced.
 */
export const LOCATION_DELETE_WARNING =
  "This can't be undone. Deleting this location also permanently deletes " +
  "everything inside it: all sub-locations, current stock on hand, count " +
  "history and submissions, its par template and par lines, and any alerts. " +
  "Catalog items themselves are not deleted.";
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx jest src/features/inventory/__tests__/location-delete-copy.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add src/features/inventory/location-delete-copy.ts src/features/inventory/__tests__/location-delete-copy.test.ts
git commit -m "feat: add location delete cascade warning copy"
```

---

## Task 5: `LocationActionsSheet` component

**Files:**
- Create: `src/features/inventory/components/LocationActionsSheet.tsx`

**Interfaces:**
- Consumes: `BottomSheet`, `BottomSheetRef` (`@/components/ui/BottomSheet`); `Button`, `Text` (`@/components/ui`); `useThemeColors`; `getErrorMessage` (`@/lib/api-error`); `useDeleteInventoryUnitMutation` (Task 2); `LOCATION_DELETE_WARNING` (Task 4); `Trash2` from `lucide-react-native`.
- Produces:
  ```ts
  interface LocationActionsSheetProps {
    ref?: Ref<BottomSheetRef>;
    orgId: string | undefined;
    unitId: string;
    parent: string | null;
    onDeleted: () => void;
  }
  function LocationActionsSheet(props): JSX.Element
  ```

- [ ] **Step 1: Create the component**

Create `src/features/inventory/components/LocationActionsSheet.tsx`:

```tsx
import { Trash2 } from "lucide-react-native";
import { useState, type Ref } from "react";
import { Pressable, View } from "react-native";

import { BottomSheet, type BottomSheetRef } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/hooks/useThemeColors";
import { getErrorMessage } from "@/lib/api-error";

import { LOCATION_DELETE_WARNING } from "../location-delete-copy";
import { useDeleteInventoryUnitMutation } from "../mutations";

export interface LocationActionsSheetProps {
  ref?: Ref<BottomSheetRef>;
  orgId: string | undefined;
  unitId: string;
  /** The unit's parent id (for cache invalidation); null for a top-level location. */
  parent: string | null;
  /** Called after a successful delete so the parent can dismiss + navigate back. */
  onDeleted: () => void;
}

/**
 * Two-step actions sheet for a location. Step 1 lists destructive actions
 * (currently just delete); tapping Delete swaps the sheet content in place to a
 * cascade-aware confirm (Cancel / Delete). Owns the delete mutation and reports
 * success via `onDeleted`. Dismissing the sheet resets it to step 1 so it
 * reopens clean. No `Alert.alert` — this is web-safe, matching EditItemScreen.
 */
export function LocationActionsSheet({
  ref,
  orgId,
  unitId,
  parent,
  onDeleted,
}: LocationActionsSheetProps) {
  const colors = useThemeColors();
  const deleteMutation = useDeleteInventoryUnitMutation(orgId);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setConfirming(false);
    setError(null);
    deleteMutation.reset();
  };

  const onConfirmDelete = () => {
    setError(null);
    deleteMutation.mutate(
      { unitId, parent },
      {
        onSuccess: () => onDeleted(),
        onError: (err) => setError(getErrorMessage(err)),
      },
    );
  };

  return (
    <BottomSheet ref={ref} onDismiss={reset}>
      {confirming ? (
        <View className="gap-4">
          <Text variant="title" className="font-semibold">
            Delete this location?
          </Text>
          <Text tone="muted">{LOCATION_DELETE_WARNING}</Text>
          {error ? (
            <Text variant="bodySmall" tone="error">
              {error}
            </Text>
          ) : null}
          <View className="flex-row gap-3">
            <View className="flex-1">
              <Button
                label="Cancel"
                variant="secondary"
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
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Delete location"
          onPress={() => {
            setError(null);
            setConfirming(true);
          }}
          className="flex-row items-center gap-3 rounded-brand-card py-3 active:opacity-60"
        >
          <Trash2 size={20} color={colors.error} />
          <Text className="font-semibold" style={{ color: colors.error }}>
            Delete location
          </Text>
        </Pressable>
      )}
    </BottomSheet>
  );
}
```

> **Note on `Text` props:** this file uses `variant="title" | "bodySmall"` and `tone="muted" | "error"` exactly as `EditItemScreen.tsx` does. If typecheck reports an unknown `variant` value, open `src/components/ui/Text.tsx`, pick the nearest existing variant for the heading, and adjust — do not add a new variant.

- [ ] **Step 2: Typecheck**

Run: `npx tsc --noEmit`
Expected: no errors. (If `Text` variant/tone names differ, fix per the note above, then re-run.)

- [ ] **Step 3: Lint**

Run: `npm run lint`
Expected: no errors for the new file.

- [ ] **Step 4: Commit**

```bash
git add src/features/inventory/components/LocationActionsSheet.tsx
git commit -m "feat: add LocationActionsSheet with cascade-aware delete confirm"
```

---

## Task 6: Wire the header button + sheet into `LocationDetailScreen`

**Files:**
- Modify: `src/features/inventory/screens/LocationDetailScreen.tsx`

**Interfaces:**
- Consumes: `LocationActionsSheet` (Task 5); `OverflowMenuIcon` (Task 3); `BottomSheetRef` (`@/components/ui/BottomSheet`); `Pressable` (react-native); `useRef` (react).

- [ ] **Step 1: Add imports**

Add to the existing imports:

```tsx
// react — add useRef to the existing import
import { useMemo, useRef, useState } from "react";
// react-native — add Pressable to the existing import
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
```

Add these alongside the other local/component imports:

```tsx
import { OverflowMenuIcon } from "@/components/icons";
import { type BottomSheetRef } from "@/components/ui/BottomSheet";

import { LocationActionsSheet } from "../components/LocationActionsSheet";
```

- [ ] **Step 2: Add the sheet ref**

Inside `LocationDetailScreen`, near the other hooks (e.g. after `const [fabOpen, setFabOpen] = useState(false);`):

```tsx
  const actionsSheetRef = useRef<BottomSheetRef>(null);
```

- [ ] **Step 3: Add `headerRight` to the Stack.Screen**

Replace the existing:

```tsx
      <Stack.Screen options={{ title: overview?.name ?? "Location" }} />
```

with:

```tsx
      <Stack.Screen
        options={{
          title: overview?.name ?? "Location",
          // Only actionable once the location has loaded — there is nothing to
          // delete before `overview` resolves.
          headerRight: overview
            ? () => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Location options"
                  hitSlop={8}
                  onPress={() => actionsSheetRef.current?.present()}
                  className="px-2 py-1 active:opacity-60"
                >
                  <OverflowMenuIcon size={24} color={colors.textMain} />
                </Pressable>
              )
            : undefined,
        }}
      />
```

- [ ] **Step 4: Render the sheet**

Add as the last child of the root `<View className="flex-1 bg-background">`, immediately after the `<FAB.Group ... />` block (only when `overview` exists so `unitId`/`parent` are known):

```tsx
      {overview ? (
        <LocationActionsSheet
          ref={actionsSheetRef}
          orgId={orgId}
          unitId={id}
          parent={overview.parent}
          onDeleted={() => {
            actionsSheetRef.current?.dismiss();
            router.back();
          }}
        />
      ) : null}
```

- [ ] **Step 5: Typecheck**

Run: `npx tsc --noEmit`
Expected: no errors. (`overview.parent` is `string | null` on `UnitOverview` — confirmed in `types.ts`.)

- [ ] **Step 6: Lint**

Run: `npm run lint`
Expected: no errors.

- [ ] **Step 7: Full test + format check**

Run: `npm test && npm run format:check`
Expected: all jest suites pass (incl. Task 4); prettier reports no changes. If `format:check` flags the touched files, run `npm run format` and amend.

- [ ] **Step 8: Manual verification (device/web)**

1. `npm run web` (and/or a device). Open a location's detail screen.
2. Confirm the kebab icon appears top-right once the screen loads.
3. Tap it → sheet shows "Delete location" (red, trash icon).
4. Tap "Delete location" → content swaps to the confirm with the full cascade warning + Cancel/Delete.
5. Cancel returns to step 1; re-open shows step 1 (reset works).
6. Delete → sheet dismisses and you land on the parent (or the inventory list for a top-level location); the deleted location is gone from the list. For a sub-location, the parent's child cards + counts reflect the removal.

- [ ] **Step 9: Commit**

```bash
git add src/features/inventory/screens/LocationDetailScreen.tsx
git commit -m "feat: add location delete menu to LocationDetailScreen"
```

---

## Self-Review

**Spec coverage:**
- Header overflow icon → Task 3 (icon) + Task 6 (button). ✓
- Bottom sheet with delete option → Task 5 (step 1) + Task 6 (wiring). ✓
- Two-step confirm in same sheet → Task 5 (`confirming` state). ✓
- Cascade + permanence copy → Task 4 (copy, tested) + Task 5 (rendered). ✓
- `deleteInventoryUnit` API → Task 1. ✓
- Mutation w/ parent-aware invalidation (list / parent overview / subscription) → Task 2. ✓
- Navigate back, no toast, no backend → Task 6 (`onDeleted` → `router.back()`); no toast wired; no `../api` edits. ✓

**Type consistency:**
- Mutation variable shape `{ unitId, parent }` is defined in Task 2 and consumed identically in Task 5's `deleteMutation.mutate(...)`. ✓
- `LocationActionsSheet` prop names (`orgId`, `unitId`, `parent`, `onDeleted`, `ref`) defined in Task 5 match the JSX in Task 6. ✓
- `OverflowMenuIcon` (Task 3), `deleteInventoryUnit` (Task 1), `LOCATION_DELETE_WARNING` (Task 4) names match every consumer. ✓

**Placeholder scan:** none — every code step is concrete; the only conditional ("if `Text` variant differs") gives an explicit resolution path rather than deferring work.
