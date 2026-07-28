# Edit Location Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an "Edit location" action to the location actions sheet that opens a full-screen modal for editing a unit's unit type, name, and description, saving via PATCH and returning to the updated detail screen.

**Architecture:** The three form fields shared by create and edit move into a new presentational `UnitFormFields` component; `UnitForm` (create) and the new `EditLocationScreen` each own their own `useForm`. The edit screen reads its seed data from the already-cached unit overview, saves through a new `useUpdateInventoryUnitMutation`, and drives a `FloatingCloseButton` whose label flips between "Close" and "Save" off React Hook Form's `isDirty`.

**Tech Stack:** Expo Router (SDK 56), React Hook Form + Zod (`@hookform/resolvers/zod`), TanStack React Query v5, NativeWind, `@gorhom/bottom-sheet`, Jest.

Design spec: `docs/superpowers/specs/2026-07-28-edit-location-design.md`

## Global Constraints

- **Read the versioned Expo docs** at https://docs.expo.dev/versions/v56.0.0/ before writing Expo-specific code (per `AGENTS.md`).
- **No backend changes.** `PATCH /api/organizations/{orgId}/units/{unitId}/` already exists (`InventoryUnitDetailView` is a `RetrieveUpdateDestroyAPIView`). Do not edit `../api`.
- **Commit messages use Conventional Commits** type prefixes (`feat`, `fix`, `refactor`, `docs`, `test`, …). **Never** add a `Co-Authored-By: Claude` trailer.
- **Web is a first-class target.** No `Alert.alert`, no native-only APIs, no fixed pixel heights that break in a browser.
- **Color comes from tokens only** — semantic Tailwind classes (`bg-background`, `text-error`) or the `useThemeColors()` hook. Never hardcode hex.
- **Server state lives in React Query**, never in Zustand or `useState`. Forms are React Hook Form + Zod, never ad-hoc `useState`.
- **Nomenclature:** a top-level unit is a "location"; a nested one is a "sub-unit"/"subdivision". `MapPin` (`LocationIcon`) for locations, `Folder` (`SubunitIcon`) for sub-units, `Pencil` for edit.
- **Verification commands** (all pass on a clean tree today, so any failure is yours):
  - `npx jest`
  - `npx tsc --noEmit`
  - `npm run lint`
- Do not commit until the task's verification commands pass.

---

## File Structure

**Create**

| File | Responsibility |
| --- | --- |
| `src/features/inventory/unit-payload.ts` | Pure mapping from validated form values → PATCH body. |
| `src/features/inventory/__tests__/unit-payload.test.ts` | Tests for the above. |
| `src/features/inventory/components/UnitFormFields.tsx` | The three shared fields + unit-type picker + inline create-type sheet. Presentational; the caller owns the form. |
| `src/features/inventory/screens/EditLocationScreen.tsx` | The edit modal: seeds from the overview, owns `useForm`, the save mutation, and the floating pill. |
| `src/app/(protected)/(tab1)/locations/edit.tsx` | Route file — a one-line re-export. |

**Modify**

| File | Change |
| --- | --- |
| `src/features/inventory/schemas.ts` | Rename `createLocationSchema`/`CreateLocationInput` → `unitFormSchema`/`UnitFormInput`. |
| `src/features/inventory/types.ts` | Add `UpdateInventoryUnitRequest`. |
| `src/features/inventory/api.ts` | Add `updateInventoryUnit`. |
| `src/features/inventory/mutations.ts` | Add `useUpdateInventoryUnitMutation`. |
| `src/features/inventory/components/UnitForm.tsx` | Delegate its fields to `UnitFormFields`. |
| `src/features/inventory/components/LocationActionsSheet.tsx` | Add the Edit action + `onEdit` prop. |
| `src/features/inventory/screens/LocationDetailScreen.tsx` | Wire `onEdit` to push the edit route. |
| `src/app/(protected)/(tab1)/_layout.tsx` | Register `locations/edit` as a full-screen modal. |

**Out of scope:** re-parenting a unit, deleting from the edit screen, and the actions sheet's existing delete copy (it says "location" regardless of level — a pre-existing inconsistency this plan deliberately leaves alone).

---

## Task 1: Shared schema + update payload builder

**Files:**
- Modify: `src/features/inventory/schemas.ts:3-14`
- Modify: `src/features/inventory/components/UnitForm.tsx:20,69-70`
- Modify: `src/features/inventory/types.ts` (add after `CreateInventoryUnitRequest`, ~line 52)
- Create: `src/features/inventory/unit-payload.ts`
- Test: `src/features/inventory/__tests__/unit-payload.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces:
  - `unitFormSchema` (Zod object) and `type UnitFormInput = { unitType: string; name: string; description?: string }` from `../schemas`
  - `interface UpdateInventoryUnitRequest { name: string; unit_type: string; description: string }` from `../types`
  - `buildUpdateUnitPayload(input: UnitFormInput): UpdateInventoryUnitRequest` from `../unit-payload`

**Background:** `createLocationSchema` already describes exactly the fields the edit form needs — it was just named after its first caller. Renaming it to `unitFormSchema` keeps one source of truth. Only two files reference the old names.

The payload builder exists because edit inverts a create-time rule: `CreateInventoryUnitRequest` *omits* a blank description, but an edit must send `description: ""` or the server keeps the old text. That asymmetry is the thing worth testing.

- [ ] **Step 1: Write the failing test**

Create `src/features/inventory/__tests__/unit-payload.test.ts`:

```ts
import type { UnitFormInput } from "../schemas";
import { buildUpdateUnitPayload } from "../unit-payload";

const base: UnitFormInput = {
  unitType: "type-1",
  name: "Ambulance 12",
  description: "",
};

describe("buildUpdateUnitPayload", () => {
  it("maps form fields onto the wire names", () => {
    expect(buildUpdateUnitPayload({ ...base, description: "Bay 3" })).toEqual({
      name: "Ambulance 12",
      unit_type: "type-1",
      description: "Bay 3",
    });
  });

  it("sends a cleared description as \"\" instead of omitting it", () => {
    const payload = buildUpdateUnitPayload(base);
    expect(payload).toHaveProperty("description", "");
  });

  it("treats an absent description as cleared", () => {
    const payload = buildUpdateUnitPayload({
      unitType: "type-1",
      name: "Rig 4",
    });
    expect(payload.description).toBe("");
  });

  it("trims the name and description", () => {
    const payload = buildUpdateUnitPayload({
      ...base,
      name: "  Rig 4  ",
      description: "  Left cabinet  ",
    });
    expect(payload.name).toBe("Rig 4");
    expect(payload.description).toBe("Left cabinet");
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx jest unit-payload`
Expected: FAIL — `Cannot find module '../unit-payload'`.

- [ ] **Step 3: Rename the schema**

In `src/features/inventory/schemas.ts`, replace the `createLocationSchema` block (lines 3–14) with:

```ts
/**
 * The shared unit form — create location, create subdivision, and edit either.
 * `unitType` holds a `UnitType` UUID and is required (the product categorizes
 * every unit); `name` is required; `description` is optional.
 */
export const unitFormSchema = z.object({
  unitType: z.string().min(1, "Make a selection"),
  name: z.string().trim().min(1, "Name is required").max(255),
  description: z.string().trim().max(1000).optional(),
});

export type UnitFormInput = z.infer<typeof unitFormSchema>;
```

In `src/features/inventory/components/UnitForm.tsx`, update the import on line 20 and the `useForm` call on lines 69–70:

```tsx
import { unitFormSchema, type UnitFormInput } from "../schemas";
```

```tsx
  const { control, handleSubmit, formState, setValue } =
    useForm<UnitFormInput>({
      resolver: zodResolver(unitFormSchema),
      defaultValues: { unitType: "", name: "", description: "" },
      mode: "onChange",
    });
```

- [ ] **Step 4: Add the request type**

In `src/features/inventory/types.ts`, add immediately after the `CreateInventoryUnitRequest` interface:

```ts
/**
 * Payload for editing an inventory unit (PATCH). Unlike the create request,
 * every field is required here and always sent: a cleared description has to
 * travel as `""` to actually clear it server-side — omitting it would leave the
 * old text in place.
 */
export interface UpdateInventoryUnitRequest {
  name: string;
  unit_type: string;
  description: string;
}
```

- [ ] **Step 5: Write the payload builder**

Create `src/features/inventory/unit-payload.ts`:

```ts
import type { UnitFormInput } from "./schemas";
import type { UpdateInventoryUnitRequest } from "./types";

/**
 * Turn validated unit-form values into a PATCH body for an inventory unit. All
 * three fields are always present — an edit that drops a blank `description`
 * (the way the create payload does) would silently keep text the user just
 * deleted. Trimming is belt-and-braces: the schema already trims on parse.
 */
export function buildUpdateUnitPayload(
  input: UnitFormInput,
): UpdateInventoryUnitRequest {
  return {
    name: input.name.trim(),
    unit_type: input.unitType,
    description: input.description?.trim() ?? "",
  };
}
```

- [ ] **Step 6: Run the tests to verify they pass**

Run: `npx jest unit-payload`
Expected: PASS — 4 tests.

- [ ] **Step 7: Verify nothing else broke**

Run: `npx jest && npx tsc --noEmit && npm run lint`
Expected: all pass, no output errors. (`tsc` catches any missed `createLocationSchema` reference.)

- [ ] **Step 8: Commit**

```bash
git add src/features/inventory/schemas.ts src/features/inventory/types.ts src/features/inventory/unit-payload.ts src/features/inventory/__tests__/unit-payload.test.ts src/features/inventory/components/UnitForm.tsx
git commit -m "refactor: share the unit form schema and add an update-unit payload builder"
```

---

## Task 2: API call + update mutation

**Files:**
- Modify: `src/features/inventory/api.ts` (add above `deleteInventoryUnit`, ~line 216)
- Modify: `src/features/inventory/mutations.ts` (add after `useDeleteInventoryUnitMutation`, ~line 100)

**Interfaces:**
- Consumes: `UpdateInventoryUnitRequest` (Task 1).
- Produces:
  - `updateInventoryUnit(orgId: string, unitId: string, payload: UpdateInventoryUnitRequest): Promise<InventoryUnit>` from `./api`
  - `useUpdateInventoryUnitMutation(orgId: string | undefined)` from `../mutations`, whose `mutate` takes `{ unitId: string; parent: string | null; payload: UpdateInventoryUnitRequest }`

**Background:** This repo has no network tests — `__tests__` covers pure logic only. Verification here is `tsc` plus the manual pass at the end of the plan. Follow `useUpdateItemMutation` (`mutations.ts:379`) for shape.

The `parent` variable is passed in (not read from the response) because the mutation needs to know which *other* overview to refresh; it mirrors `useDeleteInventoryUnitMutation`, which takes `parent` the same way and for the same reason.

- [ ] **Step 1: Add the API function**

In `src/features/inventory/api.ts`, add `UpdateInventoryUnitRequest` to the `import type { … } from "./types"` list (alphabetical — it goes just before `UpdateItemRequest`), then insert this function immediately **above** `deleteInventoryUnit`:

```ts
/**
 * Edit an inventory unit ("location" or subdivision) — PATCH on the same detail
 * endpoint delete uses (`InventoryUnitDetailView`, a RetrieveUpdateDestroy
 * view). Send the full set of editable fields; a blank `description` clears it.
 */
export async function updateInventoryUnit(
  orgId: string,
  unitId: string,
  payload: UpdateInventoryUnitRequest,
): Promise<InventoryUnit> {
  const { data } = await apiClient.patch<InventoryUnit>(
    `/api/organizations/${orgId}/units/${unitId}/`,
    payload,
  );
  return data;
}
```

- [ ] **Step 2: Add the mutation**

In `src/features/inventory/mutations.ts`:

1. Add `updateInventoryUnit` to the `from "./api"` import list (alphabetical — just before `updateItem`).
2. Add `UpdateInventoryUnitRequest` to the `from "./types"` type import list (just before `UpdateItemRequest`).
3. Insert this after `useDeleteInventoryUnitMutation` (which ends at line 100):

```ts
/**
 * Edit an inventory unit ("location" or subdivision). On success, refresh the
 * unit's own overview (the screen the editor returns to — it stays mounted
 * behind the modal, so the refetch overlaps the dismiss animation), the units
 * list (the Inventory card shows the name and type), and, when the unit is
 * nested, its parent's overview (whose sub-unit card shows the name). Editing
 * doesn't move org-wide usage, so the subscription gate is left alone — unlike
 * create and delete. Idle until an org id is known.
 */
export function useUpdateInventoryUnitMutation(orgId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      unitId,
      payload,
    }: {
      unitId: string;
      parent: string | null;
      payload: UpdateInventoryUnitRequest;
    }) => updateInventoryUnit(orgId as string, unitId, payload),
    onSuccess: (_data, { unitId, parent }) => {
      queryClient.invalidateQueries({
        queryKey: inventoryKeys.overview(orgId ?? "", unitId),
      });
      queryClient.invalidateQueries({
        queryKey: inventoryKeys.units(orgId ?? ""),
      });
      if (parent) {
        queryClient.invalidateQueries({
          queryKey: inventoryKeys.overview(orgId ?? "", parent),
        });
      }
    },
  });
}
```

- [ ] **Step 3: Verify**

Run: `npx tsc --noEmit && npm run lint && npx jest`
Expected: all pass.

- [ ] **Step 4: Commit**

```bash
git add src/features/inventory/api.ts src/features/inventory/mutations.ts
git commit -m "feat: add an update-inventory-unit api call and mutation"
```

---

## Task 3: Extract `UnitFormFields`

**Files:**
- Create: `src/features/inventory/components/UnitFormFields.tsx`
- Modify: `src/features/inventory/components/UnitForm.tsx` (whole file)

**Interfaces:**
- Consumes: `UnitFormInput` (Task 1).
- Produces: `<UnitFormFields orgId level control errors setValue nameLabel namePlaceholder />` from `../components/UnitFormFields`, with props:

```ts
export interface UnitFormFieldsProps {
  orgId: string | undefined;
  level: UnitLevel;                     // "top" | "sub"
  control: Control<UnitFormInput>;
  errors: FieldErrors<UnitFormInput>;
  setValue: UseFormSetValue<UnitFormInput>;
  nameLabel: string;
  namePlaceholder: string;
}
```

**Background:** This is a pure move — no behavior change. `UnitForm`'s public props and rendered output stay identical, so `CreateLocationScreen` and `CreateSubdivisionScreen` need no edits. The fields component takes `control`/`setValue` rather than owning a form, so the edit screen can hold `formState.isDirty` for its floating pill.

Everything the *fields* need travels with them: the unit-types query, the picker, the "create a new type" link and its subscription gate, the `CreateUnitTypeSheet`, and the "Created!" toast.

- [ ] **Step 1: Create the fields component**

Create `src/features/inventory/components/UnitFormFields.tsx`:

```tsx
import { useRef } from "react";
import {
  Controller,
  type Control,
  type FieldErrors,
  type UseFormSetValue,
} from "react-hook-form";
import { Pressable, View } from "react-native";

import { LocationIcon, SubunitIcon } from "@/components/icons";
import { Text } from "@/components/ui/Text";
import { TextInput } from "@/components/ui/TextInput";
import { useToast } from "@/components/ui/Toast";
import { useThemeColors } from "@/hooks/useThemeColors";
import { useSubscriptionGate } from "@/features/organizations/use-subscription-gate";

import {
  CreateUnitTypeSheet,
  type CreateUnitTypeSheetRef,
} from "./CreateUnitTypeSheet";
import { UnitTypePicker } from "./UnitTypePicker";
import { useUnitTypesQuery } from "../queries";
import type { UnitFormInput } from "../schemas";
import type { UnitLevel } from "../types";

export interface UnitFormFieldsProps {
  orgId: string | undefined;
  level: UnitLevel;
  control: Control<UnitFormInput>;
  errors: FieldErrors<UnitFormInput>;
  setValue: UseFormSetValue<UnitFormInput>;
  nameLabel: string;
  namePlaceholder: string;
}

/**
 * The three fields every unit form edits — unit type, name, description — plus
 * everything the type picker needs to stand on its own: the org's types, the
 * inline create-a-type sheet, and the entitlement gate around it. The owning
 * form supplies `control`/`setValue`, so create (UnitForm) and edit
 * (EditLocationScreen) each keep their own `useForm` and submit affordance.
 */
export function UnitFormFields({
  orgId,
  level,
  control,
  errors,
  setValue,
  nameLabel,
  namePlaceholder,
}: UnitFormFieldsProps) {
  const colors = useThemeColors();
  const toast = useToast();
  // Name-field icon tracks the unit level: a location pin for top-level units,
  // the subunit folder for subdivisions.
  const NameIcon = level === "top" ? LocationIcon : SubunitIcon;
  // Noun for the picked type: "sub-unit type" for subdivisions, "unit type" for
  // top-level locations.
  const noun = level === "sub" ? "sub-unit type" : "unit type";
  const unitTypesQuery = useUnitTypesQuery(orgId, level);
  const unitTypeSheetRef = useRef<CreateUnitTypeSheetRef>(null);
  const { guard } = useSubscriptionGate();
  const openCreateType = () =>
    guard("unit_types", () => unitTypeSheetRef.current?.present());

  const handleUnitTypeCreated = (unitType: { id: string }) => {
    setValue("unitType", unitType.id, {
      shouldValidate: true,
      shouldDirty: true,
    });
    toast.show({
      variant: "success",
      message: "Created!",
      size: "micro",
    });
  };

  return (
    <>
      <View className="gap-4">
        <View className="gap-2">
          <Controller
            control={control}
            name="unitType"
            render={({ field: { onChange, value } }) => (
              <UnitTypePicker
                level={level}
                value={value}
                onChange={onChange}
                unitTypes={unitTypesQuery.data?.results ?? []}
                isPending={unitTypesQuery.isPending && !!orgId}
                isError={unitTypesQuery.isError}
                error={errors.unitType?.message}
                onCreateType={openCreateType}
              />
            )}
          />
          <Pressable
            accessibilityRole="button"
            hitSlop={4}
            onPress={openCreateType}
            className="self-start active:opacity-70"
          >
            <Text variant="bodySmall" tone="muted">
              Don&apos;t see the {noun} you need?{" "}
              <Text variant="bodySmall" tone="primary" className="font-semibold">
                Create a new type
              </Text>
            </Text>
          </Pressable>
        </View>

        <Controller
          control={control}
          name="name"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              label={nameLabel}
              icon={<NameIcon size={16} color={colors.textMuted} />}
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.name?.message}
              placeholder={namePlaceholder}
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
              <Text variant="label" tone="muted">
                Description
                <Text variant="label" tone="muted" className="opacity-60">
                  {" "}
                  (Optional)
                </Text>
              </Text>
              <TextInput
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.description?.message}
                placeholder="What's kept here, or how to find it?"
                multiline
                numberOfLines={4}
              />
            </View>
          )}
        />
      </View>

      <CreateUnitTypeSheet
        ref={unitTypeSheetRef}
        orgId={orgId}
        level={level}
        onCreated={handleUnitTypeCreated}
      />
    </>
  );
}
```

- [ ] **Step 2: Rewrite `UnitForm` to use it**

Replace the entire contents of `src/features/inventory/components/UnitForm.tsx` with:

```tsx
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";

import { UnitFormFields } from "./UnitFormFields";
import { unitFormSchema, type UnitFormInput } from "../schemas";
import type { UnitLevel } from "../types";

export interface UnitFormValues {
  name: string;
  unitType: string;
  description?: string;
}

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

/** Create-a-unit form: intro copy, the shared unit fields, and a submit button.
 *  Powers both create-location and create-subdivision. Editing an existing unit
 *  uses the same fields via `UnitFormFields`, but owns its own form (see
 *  `EditLocationScreen`), because its save control lives outside the scroll view. */
export function UnitForm({
  orgId,
  level,
  introCopy,
  nameLabel,
  namePlaceholder,
  submitLabel,
  submitting,
  errorMessage,
  onSubmit,
}: UnitFormProps) {
  const { control, handleSubmit, formState, setValue } = useForm<UnitFormInput>({
    resolver: zodResolver(unitFormSchema),
    defaultValues: { unitType: "", name: "", description: "" },
    mode: "onChange",
  });

  const submit = handleSubmit((values) => {
    const description = values.description?.trim();
    onSubmit({
      name: values.name.trim(),
      unitType: values.unitType,
      ...(description ? { description } : {}),
    });
  });

  return (
    <View className="w-full max-w-md gap-6 self-center">
      <Text tone="muted">{introCopy}</Text>

      <UnitFormFields
        orgId={orgId}
        level={level}
        control={control}
        errors={formState.errors}
        setValue={setValue}
        nameLabel={nameLabel}
        namePlaceholder={namePlaceholder}
      />

      {errorMessage ? (
        <Text variant="bodySmall" tone="error">
          {errorMessage}
        </Text>
      ) : null}

      <Button
        label={submitLabel}
        onPress={submit}
        loading={submitting}
        disabled={!formState.isValid || !orgId}
      />
    </View>
  );
}
```

- [ ] **Step 3: Verify**

Run: `npx tsc --noEmit && npm run lint && npx jest`
Expected: all pass.

- [ ] **Step 4: Verify the create flows still look right**

Run the app (`npm start`, then open on your target). Open **Inventory → + (Add location)** and confirm the form is visually unchanged: intro copy, unit-type picker, "Create a new type" link, name, description, and a "Create location" button — with even spacing and no extra blank gap above the button. Repeat for a location's **FAB → Add a sub-unit**.

This step exists because `CreateUnitTypeSheet` moved from being a fragment sibling to sitting inside the `gap-6` column. It renders through a portal (nothing in place), so no gap should appear — confirm that visually.

- [ ] **Step 5: Commit**

```bash
git add src/features/inventory/components/UnitFormFields.tsx src/features/inventory/components/UnitForm.tsx
git commit -m "refactor: extract UnitFormFields from UnitForm"
```

---

## Task 4: The edit screen and its route

**Files:**
- Create: `src/features/inventory/screens/EditLocationScreen.tsx`
- Create: `src/app/(protected)/(tab1)/locations/edit.tsx`
- Modify: `src/app/(protected)/(tab1)/_layout.tsx` (add a `Stack.Screen` after `locations/create-subdivision`, line 52)

**Interfaces:**
- Consumes: `UnitFormFields` (Task 3), `buildUpdateUnitPayload` + `unitFormSchema`/`UnitFormInput` (Task 1), `useUpdateInventoryUnitMutation` (Task 2), and the existing `useUnitOverviewQuery(orgId, unitId)`.
- Produces: the route `/locations/edit`, taking params `{ id: string; level: "top" | "sub" }`. Task 5 navigates to it.

**Background — why `level` is a route param:** the screen could derive it from `overview.parent`, but then the header title and the unit-type picker's level would both flip a frame after load. The caller already knows it, so it's passed in.

**Background — the pill:** `FloatingCloseButton` needs no changes. When the form is dirty but invalid, `handleSubmit` short-circuits and React Hook Form paints the inline field error; the screen stays open. That is intended behavior, not a bug to guard against.

**Background — `GestureHandlerRootView` + `BottomSheetModalProvider`:** required on a `fullScreenModal` so the unit-type picker and create-type sheets render *above* the modal instead of behind it. `ModalToastOutlet` does the same job for the "Saved!" toast. Copied from `CreateSubdivisionScreen` (lines 37–39, 90).

- [ ] **Step 1: Create the screen**

Create `src/features/inventory/screens/EditLocationScreen.tsx`:

```tsx
import { BottomSheetModalProvider } from "@gorhom/bottom-sheet";
import { zodResolver } from "@hookform/resolvers/zod";
import { Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { ActivityIndicator, ScrollView, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { Button } from "@/components/ui/Button";
import {
  FLOATING_CLOSE_CLEARANCE,
  FloatingCloseButton,
} from "@/components/ui/FloatingCloseButton";
import { Text } from "@/components/ui/Text";
import { ModalToastOutlet, useToast } from "@/components/ui/Toast";
import { useActiveOrganization } from "@/features/organizations/hooks";
import { useModalDismiss } from "@/hooks/useModalDismiss";
import { getErrorMessage, getFieldErrors } from "@/lib/api-error";

import { UnitFormFields } from "../components/UnitFormFields";
import { useUpdateInventoryUnitMutation } from "../mutations";
import { useUnitOverviewQuery } from "../queries";
import { unitFormSchema, type UnitFormInput } from "../schemas";
import { buildUpdateUnitPayload } from "../unit-payload";

/** Maps API serializer field names to this form's field names for 400 mapping. */
const FIELD_MAP: Record<string, keyof UnitFormInput> = {
  name: "name",
  unit_type: "unitType",
  description: "description",
};

/**
 * Full-screen modal editor for one inventory unit's type, name, and description
 * — a location or, when `level` is "sub", a subdivision. Seeds instantly from
 * the unit overview the detail screen already cached and saves via PATCH.
 *
 * The save control is the floating pill rather than a header button: it reads
 * "Close" until the form is dirty and "Save" after, so the same reachable target
 * both discards nothing and commits changes. The header X always discards.
 */
export function EditLocationScreen() {
  const params = useLocalSearchParams<{ id: string; level?: string }>();
  const id = params.id;
  // Params arrive as strings; anything but an explicit "sub" is a top-level unit.
  const isSubUnit = params.level === "sub";
  const level = isSubUnit ? "sub" : "top";

  const toast = useToast();
  const dismiss = useModalDismiss();
  const { orgId } = useActiveOrganization();
  const overviewQuery = useUnitOverviewQuery(orgId, id);
  const updateMutation = useUpdateInventoryUnitMutation(orgId);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const { control, handleSubmit, reset, setError, setValue, formState } =
    useForm<UnitFormInput>({
      resolver: zodResolver(unitFormSchema),
      defaultValues: { unitType: "", name: "", description: "" },
      mode: "onChange",
    });

  const overview = overviewQuery.data;

  // Seed the form the first time the unit resolves — usually immediately, from
  // the detail screen's cache. Guarded by a ref rather than keyed on `overview`
  // alone: a background refetch produces a new object identity, and resetting on
  // that would silently wipe edits in progress. The reset also fixes the
  // baseline that `formState.isDirty` (and so the pill's label) compares to.
  const seeded = useRef(false);
  useEffect(() => {
    if (overview && !seeded.current) {
      seeded.current = true;
      reset({
        unitType: overview.unit_type?.id ?? "",
        name: overview.name,
        description: overview.description,
      });
    }
  }, [overview, reset]);

  const save = handleSubmit((values) => {
    setSubmitError(null);
    updateMutation.mutate(
      {
        unitId: id,
        parent: overview?.parent ?? null,
        payload: buildUpdateUnitPayload(values),
      },
      {
        onSuccess: () => {
          toast.show({
            variant: "success",
            message: "Saved!",
            size: "micro",
          });
          dismiss();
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
  });

  // Changing a value back to what it was returns the pill to "Close" — isDirty
  // compares against the seeded baseline rather than latching on first edit.
  const { isDirty } = formState;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <BottomSheetModalProvider>
        <View className="flex-1 bg-background">
          <Stack.Screen
            options={{ title: isSubUnit ? "Edit sub-unit" : "Edit location" }}
          />

          {overviewQuery.isPending ? (
            <View className="flex-1 items-center justify-center">
              <ActivityIndicator />
            </View>
          ) : overviewQuery.isError ? (
            <View className="flex-1 items-center justify-center gap-4 px-8">
              <Text tone="muted" className="text-center">
                {getErrorMessage(overviewQuery.error)}
              </Text>
              <Button
                label="Try again"
                variant="secondary"
                onPress={() => overviewQuery.refetch()}
              />
            </View>
          ) : (
            <ScrollView
              className="flex-1"
              contentContainerClassName="flex-grow px-6 pt-6"
              contentContainerStyle={{ paddingBottom: FLOATING_CLOSE_CLEARANCE }}
              keyboardShouldPersistTaps="handled"
              automaticallyAdjustKeyboardInsets
            >
              <View className="w-full max-w-md gap-6 self-center">
                <UnitFormFields
                  orgId={orgId}
                  level={level}
                  control={control}
                  errors={formState.errors}
                  setValue={setValue}
                  nameLabel={isSubUnit ? "Subdivision name" : "Location name"}
                  namePlaceholder={
                    isSubUnit
                      ? "e.g. Airway cabinet, Top shelf, Drawer 2"
                      : "e.g. Garage, Van #2, Storage room"
                  }
                />

                {submitError ? (
                  <Text variant="bodySmall" tone="error">
                    {submitError}
                  </Text>
                ) : null}
              </View>
            </ScrollView>
          )}

          <FloatingCloseButton
            label={isDirty ? "Save" : "Close"}
            loading={updateMutation.isPending}
            onPress={isDirty ? save : dismiss}
          />

          <ModalToastOutlet />
        </View>
      </BottomSheetModalProvider>
    </GestureHandlerRootView>
  );
}
```

- [ ] **Step 2: Create the route file**

Create `src/app/(protected)/(tab1)/locations/edit.tsx` with exactly one line (matching `create-subdivision.tsx`):

```tsx
export { EditLocationScreen as default } from "@/features/inventory/screens/EditLocationScreen";
```

- [ ] **Step 3: Register the route in the tab1 layout**

In `src/app/(protected)/(tab1)/_layout.tsx`, insert this `Stack.Screen` immediately after the `locations/create-subdivision` entry (which ends on line 52):

```tsx
      <Stack.Screen
        name="locations/edit"
        // fullScreenModal — same rationale as create-subdivision: the form's
        // unit-type picker sheets need to sit above the modal. The close (X)
        // lives here so it's on the route descriptor before the transition
        // runs; the screen overrides the title for sub-units.
        options={{
          title: "Edit location",
          presentation: "fullScreenModal",
          headerLeft: () => <ModalCloseButton />,
        }}
      />
```

`ModalCloseButton` is already imported in this file (line 5).

- [ ] **Step 4: Verify**

Run: `npx tsc --noEmit && npm run lint && npx jest`
Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add src/features/inventory/screens/EditLocationScreen.tsx "src/app/(protected)/(tab1)/locations/edit.tsx" "src/app/(protected)/(tab1)/_layout.tsx"
git commit -m "feat: add an edit-location modal screen"
```

---

## Task 5: Wire the Edit action into the actions sheet

**Files:**
- Modify: `src/features/inventory/components/LocationActionsSheet.tsx:1-105`
- Modify: `src/features/inventory/screens/LocationDetailScreen.tsx:334-345`

**Interfaces:**
- Consumes: the `/locations/edit` route (Task 4).
- Produces: `LocationActionsSheetProps` gains `onEdit: () => void`, called when the Edit action is tapped.

**Background:** The sheet already receives `parent`, so it derives its own label — no new prop for that. Navigation stays with `LocationDetailScreen`, matching how `onDeleted` works: the sheet reports intent, the screen routes.

The `Pencil` icon is this repo's edit affordance (see `ProfileCard.tsx:43`); `variant="tonal"` keeps it visually subordinate to the danger-colored delete beneath it.

- [ ] **Step 1: Add the Edit action to the sheet**

In `src/features/inventory/components/LocationActionsSheet.tsx`:

1. Change the import on line 1 to `import { Pencil, Trash2 } from "lucide-react-native";`
2. Add `onEdit` to the props interface, after `parent`:

```tsx
  /** Called when Edit is tapped so the parent can dismiss + open the editor. */
  onEdit: () => void;
```

3. Add `onEdit` to the destructured parameters.
4. Update the doc comment's first sentence to: `Two-step actions sheet for a location. Step 1 lists the available actions (edit, delete);`
5. Replace the non-confirming branch (the bare `<Button label="Delete location" … />` at lines 93–101) with:

```tsx
        <View className="gap-3">
          <Button
            label={parent ? "Edit sub-unit" : "Edit location"}
            variant="tonal"
            icon={<Pencil size={18} color={colors.textMain} />}
            onPress={onEdit}
          />
          <Button
            label="Delete location"
            variant="danger"
            icon={<Trash2 size={18} color={colors.error} />}
            onPress={() => {
              setError(null);
              setConfirming(true);
            }}
          />
        </View>
```

- [ ] **Step 2: Wire the screen**

In `src/features/inventory/screens/LocationDetailScreen.tsx`, add an `onEdit` prop to the `<LocationActionsSheet>` at the bottom of the file, between `parent` and `onDeleted`:

```tsx
          onEdit={() => {
            actionsSheetRef.current?.dismiss();
            router.push({
              pathname: "/locations/edit",
              params: { id, level: overview.parent ? "sub" : "top" },
            });
          }}
```

- [ ] **Step 3: Verify**

Run: `npx tsc --noEmit && npm run lint && npx jest`
Expected: all pass.

- [ ] **Step 4: Manual end-to-end verification**

Run the app (`npm start`). Walk this list and confirm each:

1. **Open** — Inventory → a location → header ⋮ → the sheet shows "Edit location" above "Delete location". Tap Edit: the sheet closes and a full-screen modal titled "Edit location" opens, pre-filled with the current type, name, and description.
2. **No changes** — the bottom pill reads **Close**. Tap it: returns to the location, nothing changed.
3. **Dirty** — edit the name. The pill flips to **Save** as you type.
4. **Revert** — undo the edit so the name matches the original. The pill flips back to **Close**.
5. **Save** — change the name, the unit type, and the description; press Save. A "Saved!" toast appears *above* the modal, the modal closes, and the location detail header shows the new name and type. Back out to Inventory: the card shows the new name too.
6. **Clear the description** — edit again, delete all the description text, Save. Reopen: the description is empty (not the old text).
7. **Invalid** — edit again, clear the name, press Save. An inline "Name is required" error appears under the name field and the modal stays open.
8. **Cancel** — edit the name, press the header **X**. Returns without saving; the old name is still shown.
9. **Create a type inline** — in the editor, tap "Create a new type"; the sheet opens *above* the modal, and creating a type selects it and flips the pill to Save.
10. **Sub-unit** — open a location, tap a sub-unit card, ⋮ → the action reads "Edit sub-unit", the modal title is "Edit sub-unit", the name field is labelled "Subdivision name", and the type picker offers sub-unit types. Save and confirm the sub-unit card on the parent screen updates.
11. **Web** — run `npm run web` and repeat steps 1–5 in the browser.

- [ ] **Step 5: Commit**

```bash
git add src/features/inventory/components/LocationActionsSheet.tsx src/features/inventory/screens/LocationDetailScreen.tsx
git commit -m "feat: add an edit action to the location actions sheet"
```

---

## Done

Leave the branch as-is when the tasks are complete — the developer runs the final manual pass and handles merging. Do not open a PR or merge to `main`.
