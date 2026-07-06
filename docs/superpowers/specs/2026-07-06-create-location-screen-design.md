# Create-location screen — design

_2026-07-06_

## Goal

Replace the placeholder at `src/app/(protected)/(tab1)/locations/create.tsx` with
a real form that creates an inventory unit ("location") for the active
organization, then returns to the Inventory list with the new location visible.

The backend endpoint is the `InventoryUnitListCreateView` (DRF), which the app
already reads from at `/api/organizations/{orgId}/units/`. Creation is a `POST`
to that same collection URL.

## Decisions

- **Unit type is required.** The model allows a null `unit_type`, but the
  product wants every location categorized. Each org ships with a few default
  unit types, so the dropdown is never empty.
- **Picker is a bottom-sheet-backed "dropdown."** There is no native select in
  the UI kit; a pressable field shows the selected type and opens the themed
  `BottomSheet` with a selectable list.
- **A future "+ add unit type" button** will sit beside the dropdown (opens a
  sheet to create a type inline). Out of scope here, but the field is laid out
  in a `flex-row` so it drops in later without rework.
- **Success = toast + back.** Invalidate the units query, `router.back()` to the
  Inventory index, and show a success toast.

## Files

- `src/app/(protected)/(tab1)/locations/create.tsx` — thin re-export of the
  feature screen (mirrors `index.tsx`).
- `src/features/inventory/screens/CreateLocationScreen.tsx` — the form screen.
- `src/features/inventory/components/UnitTypePicker.tsx` — dropdown field +
  `BottomSheet` selectable list.
- `src/features/inventory/schemas.ts` (new) — Zod schema + inferred input type.
- `src/features/inventory/mutations.ts` (new) — `useCreateInventoryUnitMutation`.
- `src/features/inventory/api.ts` — add `createInventoryUnit(orgId, payload)`.
- `src/features/inventory/types.ts` — add `CreateInventoryUnitRequest`.

## Form (React Hook Form + Zod)

Schema (`createLocationSchema`):

- `unitType` — `z.string().min(1, "Select a unit type")` (UnitType UUID).
- `name` — `z.string().trim().min(1, "Location name is required").max(255)`.
- `description` — `z.string().trim().max(1000).optional()`.

Wiring mirrors `CreateOrganizationScreen`: `zodResolver`, `mode: "onChange"`,
`Controller` around the themed `TextInput` and the `UnitTypePicker`. Submit is
disabled until `formState.isValid`; the button shows `loading` while the
mutation is pending. `description` is trimmed and omitted from the request when
blank.

## Unit-type picker

- Data from the existing `useUnitTypesQuery(orgId)`.
- Pressable field shows the selected type's name, or a placeholder.
- Tap opens `BottomSheet` listing types; selecting sets the field value and
  dismisses the sheet.
- States: pending → disabled with a spinner; error → disabled with a short
  message; loaded → interactive.

## Data flow / API

- `createInventoryUnit(orgId, payload)` → `POST /api/organizations/{orgId}/units/`
  with `{ name, unit_type, description? }`, returns the created `InventoryUnit`.
- `useCreateInventoryUnitMutation(orgId)` invalidates `inventoryKeys.units(orgId)`
  on success so the Inventory list refetches with the new location.

## Success / error handling

- Success: invalidate units query → `router.back()` → success toast via
  `useToast()`.
- Error: `getErrorMessage(mutation.error)` shown inline above the submit button;
  the mutation state persists so the user can fix input and retry.

## Cross-platform

`ScrollView` + `automaticallyAdjustKeyboardInsets`, footer button pinned outside
the scroll view, bounded `max-w-md` centered column — the same web-safe
structure as `CreateOrganizationScreen`. `BottomSheet` is already wired app-wide.
