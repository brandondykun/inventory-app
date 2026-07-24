# Units of Measure Management Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the placeholder Units of Measure screen into a full manager — list, server-side search, plan-gated create, edit, and cascade-guard-aware delete.

**Architecture:** Extend the existing inventory feature's data layer (api → queries → mutations) with update/delete/search for units of measure, then build a `UnitsOfMeasureScreen` (mirroring `ItemCatalogScreen`) and an `EditUomSheet` (mirroring `EditItemScreen` + `LocationActionsSheet`). Reuse `CreateUomSheet` unchanged for create.

**Tech Stack:** Expo Router, React Native, TanStack React Query, React Hook Form + Zod, NativeWind, FlashList, lucide-react-native.

## Global Constraints

- **Trailing slashes required** on every API path.
- **Org context** comes from `useActiveOrganization().orgId`; never send org in the body.
- **Web-safe:** no `Alert.alert` — use in-sheet confirms (this app ships to web).
- **Server state = React Query only.** Query keys are namespaced via `inventoryKeys`.
- **Terminology:** user-facing term is "unit of measure" (nomenclature skill).
- **Commits:** Conventional Commits prefix (`feat:`/`test:`/etc.); NO `Co-Authored-By: Claude` trailer.
- **Plan gate:** create is gated with `useSubscriptionGate().guard("units_of_measure", …)`.
- **Verification commands:** `npm test` (Jest; tests must live under a `__tests__/` dir and match `*.test.ts`), `npm run lint`, `npx tsc --noEmit`.
- **Existing reusables:** `getErrorMessage`/`getFieldErrors` (`@/lib/api-error`), `createUomSchema`/`CreateUomInput` (`../schemas`), `CreateUomSheet` (`../components/CreateUomSheet`), `Paginated<T>` (`@/features/organizations/types`), `organizationKeys.subscription` (`@/features/organizations/queries`).

---

### Task 1: Add `search` to the units-of-measure query key + query

**Files:**
- Modify: `src/features/inventory/queries.ts:35-36` (key), `:143-150` (hook)
- Test: `src/features/inventory/__tests__/inventory-keys.test.ts` (create)

**Interfaces:**
- Consumes: nothing new.
- Produces:
  - `inventoryKeys.unitsOfMeasure(orgId: string, search?: string)` → `readonly ["inventory", "units-of-measure", string, string]` (search defaults to `""`).
  - `useUnitsOfMeasureQuery(orgId: string | undefined, search?: string)` — unchanged return type (`UseQueryResult<Paginated<UnitOfMeasure>>`).

- [ ] **Step 1: Write the failing test**

Create `src/features/inventory/__tests__/inventory-keys.test.ts`:

```ts
import { inventoryKeys } from "../queries";

describe("inventoryKeys.unitsOfMeasure", () => {
  it("omitted search is backward-compatible with a trailing empty term", () => {
    expect(inventoryKeys.unitsOfMeasure("org-1")).toEqual([
      "inventory",
      "units-of-measure",
      "org-1",
      "",
    ]);
  });

  it("includes the search term so each term caches independently", () => {
    expect(inventoryKeys.unitsOfMeasure("org-1", "ea")).toEqual([
      "inventory",
      "units-of-measure",
      "org-1",
      "ea",
    ]);
    expect(inventoryKeys.unitsOfMeasure("org-1", "ea")).not.toEqual(
      inventoryKeys.unitsOfMeasure("org-1", "cs"),
    );
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- inventory-keys`
Expected: FAIL — current key has only 3 elements (no trailing `""`).

- [ ] **Step 3: Implement the key + hook change**

In `src/features/inventory/queries.ts`, replace the `unitsOfMeasure` key (lines 35-36):

```ts
  unitsOfMeasure: (orgId: string, search = "") =>
    [...inventoryKeys.all, "units-of-measure", orgId, search] as const,
```

Then update the hook (around line 143). Note `fetchUnitsOfMeasure`'s new `search` param arrives in Task 2 — this hook passes it now; run the test (which doesn't call the network) after Step 4, and the full typecheck after Task 2:

```ts
export function useUnitsOfMeasureQuery(
  orgId: string | undefined,
  search = "",
) {
  return useQuery({
    queryKey: inventoryKeys.unitsOfMeasure(orgId ?? "", search),
    queryFn: () => fetchUnitsOfMeasure(orgId as string, search),
    enabled: !!orgId,
  });
}
```

(Keep any other existing options on the hook — e.g. `enabled` — as they are; only the `queryKey`, `queryFn`, and signature change.)

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- inventory-keys`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/inventory/queries.ts src/features/inventory/__tests__/inventory-keys.test.ts
git commit -m "feat: make units-of-measure query search-aware"
```

---

### Task 2: API — search param, update, delete

**Files:**
- Modify: `src/features/inventory/api.ts:194-215` (fetch + create region)
- Modify: `src/features/inventory/types.ts` (add `UpdateUnitOfMeasureRequest` near `CreateUnitOfMeasureRequest` ~line 192)

**Interfaces:**
- Consumes: `apiClient` (already imported in `api.ts`), `Paginated`, `UnitOfMeasure`.
- Produces:
  - `fetchUnitsOfMeasure(orgId: string, search?: string): Promise<Paginated<UnitOfMeasure>>`
  - `updateUnitOfMeasure(orgId: string, id: string, payload: UpdateUnitOfMeasureRequest): Promise<UnitOfMeasure>`
  - `deleteUnitOfMeasure(orgId: string, id: string): Promise<void>`
  - `UpdateUnitOfMeasureRequest` = `{ name?: string; abbreviation?: string }`

- [ ] **Step 1: Add the update payload type**

In `src/features/inventory/types.ts`, directly after the `CreateUnitOfMeasureRequest` interface:

```ts
/** Partial payload for editing a unit of measure (PATCH — only changed fields). */
export interface UpdateUnitOfMeasureRequest {
  name?: string;
  abbreviation?: string;
}
```

- [ ] **Step 2: Add the `search` param to `fetchUnitsOfMeasure`**

In `src/features/inventory/api.ts`, replace the `fetchUnitsOfMeasure` body (lines 194-203):

```ts
/** An organization's units of measure (few per org — a single large page). */
export async function fetchUnitsOfMeasure(
  orgId: string,
  search = "",
): Promise<Paginated<UnitOfMeasure>> {
  const { data } = await apiClient.get<Paginated<UnitOfMeasure>>(
    `/api/organizations/${orgId}/units-of-measure/`,
    { params: { page_size: 100, ...(search ? { search } : {}) } },
  );
  return data;
}
```

- [ ] **Step 3: Add update + delete calls**

In `src/features/inventory/api.ts`, immediately after `createUnitOfMeasure` (after line 215). Add `UpdateUnitOfMeasureRequest` to the existing type import block at the top of the file:

```ts
/** Update a unit of measure (partial). */
export async function updateUnitOfMeasure(
  orgId: string,
  id: string,
  payload: UpdateUnitOfMeasureRequest,
): Promise<UnitOfMeasure> {
  const { data } = await apiClient.patch<UnitOfMeasure>(
    `/api/organizations/${orgId}/units-of-measure/${id}/`,
    payload,
  );
  return data;
}

/**
 * Delete a unit of measure. The server returns 409 when it is still referenced
 * (items, par-template lines, stock lots/adjustments, submissions); callers
 * surface that message via getErrorMessage.
 */
export async function deleteUnitOfMeasure(
  orgId: string,
  id: string,
): Promise<void> {
  await apiClient.delete(`/api/organizations/${orgId}/units-of-measure/${id}/`);
}
```

- [ ] **Step 4: Typecheck + lint**

Run: `npx tsc --noEmit && npm run lint`
Expected: no errors. (Task 1's hook now resolves against the new `fetchUnitsOfMeasure` signature.)

- [ ] **Step 5: Commit**

```bash
git add src/features/inventory/api.ts src/features/inventory/types.ts
git commit -m "feat: add update/delete/search API for units of measure"
```

---

### Task 3: Mutations — update + delete

**Files:**
- Modify: `src/features/inventory/mutations.ts` (imports at top; add hooks after `useCreateUnitOfMeasureMutation` ~line 180)

**Interfaces:**
- Consumes: `updateUnitOfMeasure`, `deleteUnitOfMeasure` (Task 2); `UpdateUnitOfMeasureRequest`; `inventoryKeys.all`; `organizationKeys.subscription`.
- Produces:
  - `useUpdateUnitOfMeasureMutation(orgId: string | undefined)` — `mutate({ id, payload }: { id: string; payload: UpdateUnitOfMeasureRequest })`, returns the updated `UnitOfMeasure`.
  - `useDeleteUnitOfMeasureMutation(orgId: string | undefined)` — `mutate(id: string)`.

- [ ] **Step 1: Extend imports**

In `src/features/inventory/mutations.ts`, add to the `./api` import block: `updateUnitOfMeasure`, `deleteUnitOfMeasure`. Add to the `./types` import block: `UpdateUnitOfMeasureRequest`.

- [ ] **Step 2: Add the two mutation hooks**

After `useCreateUnitOfMeasureMutation` (around line 180). Both invalidate every units-of-measure cache entry (all search terms) by matching the shared key prefix:

```ts
/** Update a unit of measure; refetch all units-of-measure lists (any search term). */
export function useUpdateUnitOfMeasureMutation(orgId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: UpdateUnitOfMeasureRequest;
    }) => updateUnitOfMeasure(orgId as string, id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [...inventoryKeys.all, "units-of-measure", orgId ?? ""],
      });
    },
  });
}

/**
 * Delete a unit of measure. Refetch all units-of-measure lists and the
 * entitlements gate (org-wide usage drops). A 409 (still referenced) rejects the
 * mutation; the caller renders getErrorMessage(error) inline.
 */
export function useDeleteUnitOfMeasureMutation(orgId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteUnitOfMeasure(orgId as string, id),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [...inventoryKeys.all, "units-of-measure", orgId ?? ""],
      });
      queryClient.invalidateQueries({
        queryKey: organizationKeys.subscription(orgId ?? ""),
      });
    },
  });
}
```

- [ ] **Step 3: Typecheck + lint**

Run: `npx tsc --noEmit && npm run lint`
Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add src/features/inventory/mutations.ts
git commit -m "feat: add update/delete mutations for units of measure"
```

---

### Task 4: Delete-confirm copy constant

**Files:**
- Create: `src/features/inventory/uom-delete-copy.ts`
- Test: `src/features/inventory/__tests__/uom-delete-copy.test.ts`

**Interfaces:**
- Produces: `UOM_DELETE_WARNING: string`.

Note: unlike a location (which cascades), a UOM delete is *guarded* — the server refuses (409) while anything references it. The copy must say it can't be deleted while in use, NOT that it deletes referenced records.

- [ ] **Step 1: Write the failing test**

Create `src/features/inventory/__tests__/uom-delete-copy.test.ts`:

```ts
import { UOM_DELETE_WARNING } from "../uom-delete-copy";

describe("UOM_DELETE_WARNING", () => {
  it("states the delete is permanent / irreversible", () => {
    expect(UOM_DELETE_WARNING).toMatch(/can't be undone/i);
  });

  it("explains it can't be deleted while still in use", () => {
    expect(UOM_DELETE_WARNING).toMatch(/still in use|still referenced|in use/i);
  });

  it("names example referencing records", () => {
    for (const term of [/items/i, /par/i, /stock/i]) {
      expect(UOM_DELETE_WARNING).toMatch(term);
    }
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- uom-delete-copy`
Expected: FAIL — module does not exist.

- [ ] **Step 3: Create the constant**

Create `src/features/inventory/uom-delete-copy.ts`:

```ts
/**
 * Warning shown in the delete-confirm step of the edit-UOM sheet. A unit of
 * measure is guarded server-side (409), not cascaded: it can only be deleted
 * once nothing references it. Extracted here so it is unit-testable and
 * single-sourced.
 */
export const UOM_DELETE_WARNING =
  "This can't be undone. A unit of measure can only be deleted while it's not " +
  "in use. If any items, par templates, or stock still reference it, the " +
  "delete will be blocked until you remove those references first.";
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- uom-delete-copy`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/inventory/uom-delete-copy.ts src/features/inventory/__tests__/uom-delete-copy.test.ts
git commit -m "feat: add unit-of-measure delete warning copy"
```

---

### Task 5: EditUomSheet component

**Files:**
- Create: `src/features/inventory/components/EditUomSheet.tsx`

**Interfaces:**
- Consumes: `useUpdateUnitOfMeasureMutation`, `useDeleteUnitOfMeasureMutation` (Task 3); `createUomSchema`/`CreateUomInput` (`../schemas`); `UOM_DELETE_WARNING` (Task 4); `UnitOfMeasure` (`../types`); `BottomSheet`/`BottomSheetRef`, `Button`, `Text`, `TextInput`, `useToast`, `useThemeColors`, `getErrorMessage`/`getFieldErrors`.
- Produces:
  - `EditUomSheetRef` = `{ present: (uom: UnitOfMeasure) => void }`
  - `EditUomSheetProps` = `{ ref?: Ref<EditUomSheetRef>; orgId: string | undefined }`
  - `EditUomSheet(props)` component.

This is a UI component; the repo unit-tests pure logic, not RN components, so verification is typecheck + lint (behavior is exercised in Task 6's manual run). Model it closely on `CreateUomSheet.tsx` (form + sheet) and `LocationActionsSheet.tsx` (in-sheet two-step delete confirm).

- [ ] **Step 1: Create the component**

Create `src/features/inventory/components/EditUomSheet.tsx`:

```tsx
import { zodResolver } from "@hookform/resolvers/zod";
import { Ruler, Trash2, X } from "lucide-react-native";
import {
  useImperativeHandle,
  useRef,
  useState,
  type Ref,
} from "react";
import { Controller, useForm } from "react-hook-form";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BottomSheet, type BottomSheetRef } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { TextInput } from "@/components/ui/TextInput";
import { useToast } from "@/components/ui/Toast";
import { useThemeColors } from "@/hooks/useThemeColors";
import { getErrorMessage, getFieldErrors } from "@/lib/api-error";

import {
  useDeleteUnitOfMeasureMutation,
  useUpdateUnitOfMeasureMutation,
} from "../mutations";
import { createUomSchema, type CreateUomInput } from "../schemas";
import type { UnitOfMeasure } from "../types";
import { UOM_DELETE_WARNING } from "../uom-delete-copy";

export interface EditUomSheetRef {
  present: (uom: UnitOfMeasure) => void;
}

export interface EditUomSheetProps {
  ref?: Ref<EditUomSheetRef>;
  orgId: string | undefined;
}

// Maps API validation keys to form fields (e.g. duplicate-name 400 -> name).
const FIELD_MAP: Record<string, keyof CreateUomInput> = {
  name: "name",
  abbreviation: "abbreviation",
};

/**
 * Edit a unit of measure inline. Pre-fills name/abbreviation from the presented
 * UOM, PATCHes changed fields, and maps 400 field errors back onto the form. A
 * Delete button swaps the sheet content in place to a guard-aware confirm
 * (Cancel / Delete), surfacing the 409 "still in use" message inline. Web-safe:
 * no Alert.alert.
 */
export function EditUomSheet({ ref, orgId }: EditUomSheetProps) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const sheetRef = useRef<BottomSheetRef>(null);
  const [uom, setUom] = useState<UnitOfMeasure | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const updateMutation = useUpdateUnitOfMeasureMutation(orgId);
  const deleteMutation = useDeleteUnitOfMeasureMutation(orgId);

  const { control, handleSubmit, formState, reset, setError } =
    useForm<CreateUomInput>({
      resolver: zodResolver(createUomSchema),
      defaultValues: { name: "", abbreviation: "" },
      mode: "onChange",
    });

  useImperativeHandle(ref, () => ({
    present: (next: UnitOfMeasure) => {
      setUom(next);
      setConfirming(false);
      setSubmitError(null);
      setDeleteError(null);
      updateMutation.reset();
      deleteMutation.reset();
      reset({ name: next.name, abbreviation: next.abbreviation ?? "" });
      sheetRef.current?.present();
    },
  }));

  const submit = () => {
    handleSubmit((values) => {
      if (!uom) return;
      setSubmitError(null);
      const abbreviation = values.abbreviation?.trim() ?? "";
      updateMutation.mutate(
        { id: uom.id, payload: { name: values.name.trim(), abbreviation } },
        {
          onSuccess: () => {
            sheetRef.current?.dismiss();
            toast.show({ variant: "success", message: "Saved", size: "micro" });
          },
          onError: (error) => {
            const fieldErrors = getFieldErrors(error);
            let mapped = false;
            for (const [apiField, message] of Object.entries(fieldErrors)) {
              const formField = FIELD_MAP[apiField];
              if (formField) {
                setError(formField, { message });
                mapped = true;
              }
            }
            if (!mapped) setSubmitError(getErrorMessage(error));
          },
        },
      );
    })();
  };

  const onConfirmDelete = () => {
    if (!uom) return;
    setDeleteError(null);
    deleteMutation.mutate(uom.id, {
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
      topInset={insets.top}
      stackBehavior="push"
      keyboardBehavior="interactive"
      keyboardBlurBehavior="restore"
      android_keyboardInputMode="adjustResize"
    >
      {confirming ? (
        <View className="gap-4">
          <Text variant="title" className="font-semibold">
            Delete this unit of measure?
          </Text>
          <Text tone="muted">{UOM_DELETE_WARNING}</Text>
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
              <Text variant="h3">Edit Unit of Measure</Text>
              <Text variant="bodySmall" tone="muted">
                Rename it or update its abbreviation.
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
                label="Unit name"
                icon={<Ruler size={18} color={colors.textMuted} />}
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={formState.errors.name?.message}
                placeholder="e.g. Each, Box, Case"
                autoCapitalize="words"
                returnKeyType="next"
              />
            )}
          />

          <Controller
            control={control}
            name="abbreviation"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                bottomSheet
                label="Abbreviation (optional)"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={formState.errors.abbreviation?.message}
                placeholder="e.g. ea, bx"
                autoCapitalize="none"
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
            label="Delete unit"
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

- [ ] **Step 2: Typecheck + lint**

Run: `npx tsc --noEmit && npm run lint`
Expected: no errors. (If `BottomSheet` lacks any prop used here, cross-check against `CreateUomSheet.tsx`, which uses the same set.)

- [ ] **Step 3: Commit**

```bash
git add src/features/inventory/components/EditUomSheet.tsx
git commit -m "feat: add EditUomSheet with guard-aware delete confirm"
```

---

### Task 6: UnitsOfMeasureScreen + route wiring

**Files:**
- Create: `src/features/inventory/screens/UnitsOfMeasureScreen.tsx`
- Modify: `src/app/(protected)/(tab2)/units-of-measure.tsx` (replace placeholder)

**Interfaces:**
- Consumes: `useUnitsOfMeasureQuery` (Task 1), `CreateUomSheet`/`CreateUomSheetRef`, `EditUomSheet`/`EditUomSheetRef` (Task 5), `useActiveOrganization`, `useSubscriptionGate`, `UnitOfMeasure`.
- Produces: `UnitsOfMeasureScreen()` default-exportable screen.

UI component — verification is typecheck + lint + a manual run. Mirror `ItemCatalogScreen.tsx`: centered `max-w-2xl` FlashList, module-scope search header (keeps input focus), plan-gated `+` in the header.

- [ ] **Step 1: Create the screen**

Create `src/features/inventory/screens/UnitsOfMeasureScreen.tsx`:

```tsx
import { FlashList } from "@shopify/flash-list";
import { Stack } from "expo-router";
import { Plus, Ruler, Search } from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { TextInput } from "@/components/ui/TextInput";
import { useActiveOrganization } from "@/features/organizations/hooks";
import { useSubscriptionGate } from "@/features/organizations/use-subscription-gate";
import { useThemeColors } from "@/hooks/useThemeColors";
import { getErrorMessage } from "@/lib/api-error";

import {
  CreateUomSheet,
  type CreateUomSheetRef,
} from "../components/CreateUomSheet";
import { EditUomSheet, type EditUomSheetRef } from "../components/EditUomSheet";
import { useUnitsOfMeasureQuery } from "../queries";
import type { UnitOfMeasure } from "../types";

/** Full-width hairline between rows. */
function UomRowSeparator() {
  return <View className="h-px bg-border" />;
}

/**
 * List header: search field + result count. Defined at module scope and passed
 * as an ELEMENT so the input keeps focus across keystrokes (no remount).
 */
function UomListHeader({
  count,
  search,
  onSearchChange,
}: {
  count: number | undefined;
  search: string;
  onSearchChange: (value: string) => void;
}) {
  const colors = useThemeColors();
  return (
    <View className="gap-3 px-4 pb-3 pt-4">
      <TextInput
        icon={<Search size={18} color={colors.textMuted} />}
        value={search}
        onChangeText={onSearchChange}
        placeholder="Search units of measure"
        autoCapitalize="none"
        autoCorrect={false}
      />
      {count !== undefined ? (
        <Text variant="caption" tone="muted">
          {count} {count === 1 ? "unit" : "units"}
        </Text>
      ) : null}
    </View>
  );
}

/** One unit-of-measure row: name + abbreviation badge. */
function UomRow({
  uom,
  onPress,
}: {
  uom: UnitOfMeasure;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="flex-row items-center justify-between gap-3 px-4 py-3 active:opacity-60"
    >
      <Text className="flex-1" numberOfLines={1}>
        {uom.name}
      </Text>
      {uom.abbreviation ? (
        <Text variant="bodySmall" tone="muted">
          {uom.abbreviation}
        </Text>
      ) : null}
    </Pressable>
  );
}

/** Searchable manager for the org's units of measure: create, edit, delete. */
export function UnitsOfMeasureScreen() {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const { orgId } = useActiveOrganization();
  const { guard } = useSubscriptionGate();

  const createSheetRef = useRef<CreateUomSheetRef>(null);
  const editSheetRef = useRef<EditUomSheetRef>(null);

  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const uomsQuery = useUnitsOfMeasureQuery(orgId, debounced);
  const uoms = useMemo(() => uomsQuery.data?.results ?? [], [uomsQuery.data]);
  const totalCount = uomsQuery.data?.count ?? uoms.length;

  const openCreate = () =>
    guard("units_of_measure", () => createSheetRef.current?.present());

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen
        options={{
          title: "Units of measure",
          headerRight: () => (
            <View className="flex-row items-center gap-4 px-2">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Add unit of measure"
                hitSlop={8}
                onPress={openCreate}
                className="p-1 active:opacity-60"
              >
                <Plus size={24} color={colors.primary} />
              </Pressable>
            </View>
          ),
        }}
      />

      <View className="w-full max-w-2xl flex-1 self-center">
        <FlashList
          data={uoms}
          keyExtractor={(uom) => uom.id}
          renderItem={({ item }) => (
            <UomRow uom={item} onPress={() => editSheetRef.current?.present(item)} />
          )}
          ItemSeparatorComponent={UomRowSeparator}
          ListHeaderComponent={
            <UomListHeader
              count={uoms.length > 0 ? totalCount : undefined}
              search={search}
              onSearchChange={setSearch}
            />
          }
          ListEmptyComponent={
            uomsQuery.isPending && !!orgId ? (
              <View className="items-center py-12">
                <ActivityIndicator color={colors.primary} />
              </View>
            ) : uomsQuery.isError ? (
              <View className="items-center gap-3 py-12">
                <Text tone="muted" className="text-center">
                  {getErrorMessage(uomsQuery.error)}
                </Text>
                <Button
                  label="Try again"
                  variant="secondary"
                  onPress={() => uomsQuery.refetch()}
                />
              </View>
            ) : (
              <View className="items-center gap-1 py-12">
                <Ruler size={28} color={colors.textMuted} />
                <Text tone="muted" className="text-center">
                  {debounced
                    ? "No units match your search."
                    : "No units of measure yet — tap + to add your first."}
                </Text>
              </View>
            )
          }
          contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        />
      </View>

      <CreateUomSheet ref={createSheetRef} orgId={orgId} onCreated={() => {}} />
      <EditUomSheet ref={editSheetRef} orgId={orgId} />
    </View>
  );
}
```

- [ ] **Step 2: Wire the route**

Replace the entire contents of `src/app/(protected)/(tab2)/units-of-measure.tsx`:

```tsx
import { UnitsOfMeasureScreen } from "@/features/inventory/screens/UnitsOfMeasureScreen";

export default function UnitsOfMeasureRoute() {
  return <UnitsOfMeasureScreen />;
}
```

- [ ] **Step 3: Typecheck, lint, and full test run**

Run: `npx tsc --noEmit && npm run lint && npm test`
Expected: no type/lint errors; all tests pass.

- [ ] **Step 4: Manual smoke (user-driven E2E)**

Run: `npm run web` (or `npm run ios`). Navigate to the Units of measure screen and confirm: list loads, search filters, `+` opens create (and routes to the gate when at limit), tapping a row opens edit, saving persists, delete asks to confirm, and a delete of an in-use unit shows the 409 message inline. Per standing workflow, the user performs final E2E + merge.

- [ ] **Step 5: Commit**

```bash
git add "src/app/(protected)/(tab2)/units-of-measure.tsx" src/features/inventory/screens/UnitsOfMeasureScreen.tsx
git commit -m "feat: build units of measure management screen"
```

---

## Self-Review

**Spec coverage:**
- Fetch + display UOMs → Task 6 (list) on Task 1 query. ✓
- Search via top text input → Task 1 (query) + Task 2 (API param) + Task 6 (debounced header). ✓
- Edit → Task 5 (EditUomSheet) on Task 2/3. ✓
- Delete with 409 handling → Task 2 (API) + Task 3 (mutation) + Task 4 (copy) + Task 5 (confirm UI). ✓
- Plan-limit check on create → Task 6 `guard("units_of_measure", …)` (create itself reused from `CreateUomSheet`, which already surfaces the `non_field_errors` plan-limit 400). ✓
- Duplicate-name 400 → Task 5 `FIELD_MAP` → `setError("name")`. ✓

**Placeholder scan:** No TBD/TODO; every code step shows full content. ✓

**Type consistency:** `useUnitsOfMeasureQuery(orgId, search)`, `inventoryKeys.unitsOfMeasure(orgId, search)`, `useUpdateUnitOfMeasureMutation().mutate({ id, payload })`, `useDeleteUnitOfMeasureMutation().mutate(id)`, `EditUomSheetRef.present(uom)`, `UpdateUnitOfMeasureRequest` — names match across Tasks 1-6. ✓

**Note for implementer:** verify `colors.error`, `colors.primary`, `colors.textMuted`, `colors.textMain`, `Button` variants (`tonal`/`danger`/`secondary`), and `toast.show({ size: "micro" })` exist by cross-referencing `CreateUomSheet.tsx`, `LocationActionsSheet.tsx`, and `ItemCatalogScreen.tsx` (all already use them). If `Plus` reads oddly for "add unit", the nomenclature skill's add-variant icons are an option — but `Plus` matches the catalog `+` affordance.
