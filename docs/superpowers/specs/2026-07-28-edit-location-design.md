# Edit Location — design

**Date:** 2026-07-28
**Status:** Approved

## Problem

`LocationActionsSheet` — the overflow-menu sheet on the location detail screen —
offers only "Delete location". There is no way to correct a location's name, fix
its unit type, or add a description after it has been created. The same sheet
opens on sub-unit detail screens (the detail screen is recursive), so sub-units
are equally uneditable.

## Goal

Add an "Edit location" action to that sheet. It opens a full-screen modal that
edits a unit's **unit type, name, and description**, saves via PATCH, updates the
screen it came from, and returns there.

Explicitly **out of scope:** re-parenting (no "move this location"), and deleting
from the edit screen (delete stays in the actions sheet).

## Decisions

| Question | Decision |
| --- | --- |
| Sub-units too? | Yes — one level-aware screen for both locations and sub-units. |
| Dirty-but-invalid Save press | Pill stays an active "Save"; pressing runs validation and reveals the inline field error, staying on the screen. |
| Form reuse | Extract a presentational `UnitFormFields`; create and edit each own their own `useForm`. |

## Backend

None required. `InventoryUnitDetailView` (`api/apps/inventory/views.py`) is a
`RetrieveUpdateDestroyAPIView`, so
`PATCH /api/organizations/{orgId}/units/{unitId}/` already accepts `name`,
`description`, and `unit_type` on `InventoryUnitSerializer`.

## Route & presentation

New route `src/app/(protected)/(tab1)/locations/edit.tsx` rendering
`EditLocationScreen`, registered in the tab1 `_layout.tsx` as
`presentation: "fullScreenModal"` with `headerLeft: () => <ModalCloseButton />`
— the same shape as `locations/create-par-template`.

Params: `id` (the unit id) and `level` (`"top" | "sub"`), both pushed from
`LocationDetailScreen`, which already knows `overview.parent`. Passing `level` as
a param rather than deriving it after the overview loads means the title and the
unit-type picker are correct on the first frame instead of flashing.

The screen wraps in `GestureHandlerRootView` + `BottomSheetModalProvider` and
renders a `ModalToastOutlet`, matching `CreateSubdivisionScreen`. Both are
required so the "create a new unit type" sheet and the save toast render *above*
the full-screen modal rather than behind it.

Copy follows `level`:

| `level` | Title | Name label |
| --- | --- | --- |
| `top` | Edit location | Location name |
| `sub` | Edit sub-unit | Subdivision name |

## Extracting `UnitFormFields`

New `src/features/inventory/components/UnitFormFields.tsx` — presentational,
props `{ orgId, level, control, errors, setValue, nameLabel, namePlaceholder }`.
It owns what the *fields* need regardless of caller:

- `useUnitTypesQuery(orgId, level)`
- the `UnitTypePicker` and the "Don't see the … you need? Create a new type" link
- `CreateUnitTypeSheet` + the subscription gate that guards opening it
- the "Created!" micro toast and the `setValue` that auto-selects a new type

`UnitForm` shrinks to its `useForm` + `<UnitFormFields />` + error text + submit
`Button`. Its public props and behavior are unchanged, so `CreateLocationScreen`
and `CreateSubdivisionScreen` need no edits.

Both forms have the same three fields with the same rules, so they share one
schema: rename `createLocationSchema` / `CreateLocationInput` →
`unitFormSchema` / `UnitFormInput` in `schemas.ts`. Only `schemas.ts` and
`UnitForm.tsx` reference the old names.

## API + mutation layer

- `types.ts` — `UpdateInventoryUnitRequest { name, unit_type, description }`. All
  three are required rather than optional: the one caller always sends all
  three (see "Save" below), so an optional shape would misdescribe it.
- `api.ts` — `updateInventoryUnit(orgId, unitId, payload)` issuing the PATCH,
  returning the updated `InventoryUnit`.
- `mutations.ts` — `useUpdateInventoryUnitMutation(orgId)`, variables
  `{ unitId, parent, payload }`. On success it invalidates:
  - `inventoryKeys.overview(orgId, unitId)` — the screen we return to;
  - `inventoryKeys.units(orgId)` — the Inventory landing card's name/type;
  - `inventoryKeys.overview(orgId, parent)` when `parent` is non-null — the
    parent's sub-unit card shows the name.

  No subscription invalidation: editing a unit doesn't move org-wide usage
  (unlike create/delete, which do).

The detail screen behind the modal stays mounted, so its refetch fires the moment
we invalidate and overlaps the dismiss animation — values are current by the time
it is visible again.

## The screen

Seeds from `useUnitOverviewQuery(orgId, id)`, already cached by the screen we
came from, so it renders populated immediately. It still handles pending and
error branches (spinner; message + "Try again") for a cold or deep-link entry,
mirroring `EditItemScreen`.

A `useEffect` `reset()`s the form to
`{ name, description, unitType: unit_type?.id ?? "" }` once the overview lands.
That also establishes the baseline RHF compares against for `isDirty`.

### The floating pill

```
label   = formState.isDirty ? "Save" : "Close"
onPress = formState.isDirty ? handleSubmit(submit) : dismiss
loading = updateMutation.isPending
```

Editing a value and changing it back returns the pill to "Close" — `isDirty` is a
comparison against the reset baseline, not a one-way flag.

When the form is dirty but invalid, `handleSubmit` short-circuits and RHF paints
the inline field error; the screen stays open. This needs no change to
`FloatingCloseButton`. Scroll content pads by `FLOATING_CLOSE_CLEARANCE`.

### Save

Sends all three fields, not just the dirty ones: an emptied description must go
over the wire as `""` to actually clear it, so the create flow's "omit when
blank" rule doesn't apply here.

- Success — micro "Saved!" toast, then `dismiss()`.
- 400 — map field errors back onto the form (`name`, `unit_type` → `unitType`,
  `description`) via `getFieldErrors`, with anything unmapped falling back to a
  screen-level error line. This is the `FIELD_MAP` pattern from `EditItemScreen`.

The header X is a plain `ModalCloseButton`: it discards changes and pops back,
with no confirmation prompt.

## Actions sheet

`LocationActionsSheet` gains an `onEdit` prop and renders an "Edit location" /
"Edit sub-unit" action above Delete on step one — `Pencil` icon (the edit icon
precedent in this repo, per `ProfileCard`), tonal variant. It derives the label
from the `parent` prop it already receives. `LocationDetailScreen` owns the
navigation, matching how `onDeleted` works today. The delete confirm step is
untouched.

## Testing

This repo tests pure logic only — there are no render tests anywhere in `src`.
So: a new `src/features/inventory/unit-payload.ts` exporting
`buildUpdateUnitPayload(values)`, with `__tests__/unit-payload.test.ts`,
following the existing `item-payload` precedent. Cases: name and description are
trimmed; an empty description serializes as `""` rather than being dropped;
`unit_type` maps from the form's `unitType`.

Manual end-to-end verification is the developer's, as usual.

## Files

**New**

- `src/app/(protected)/(tab1)/locations/edit.tsx`
- `src/features/inventory/screens/EditLocationScreen.tsx`
- `src/features/inventory/components/UnitFormFields.tsx`
- `src/features/inventory/unit-payload.ts`
- `src/features/inventory/__tests__/unit-payload.test.ts`

**Changed**

- `src/app/(protected)/(tab1)/_layout.tsx` — register the modal route
- `src/features/inventory/components/UnitForm.tsx` — delegate to `UnitFormFields`
- `src/features/inventory/components/LocationActionsSheet.tsx` — Edit action
- `src/features/inventory/screens/LocationDetailScreen.tsx` — wire `onEdit`
- `src/features/inventory/schemas.ts` — rename to `unitFormSchema`
- `src/features/inventory/types.ts` — `UpdateInventoryUnitRequest`
- `src/features/inventory/api.ts` — `updateInventoryUnit`
- `src/features/inventory/mutations.ts` — `useUpdateInventoryUnitMutation`
