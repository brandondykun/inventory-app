# Units of Measure Management Screen — Design

**Date:** 2026-07-23
**Route:** `src/app/(protected)/(tab2)/units-of-measure.tsx`

## Goal

Turn the placeholder Units of Measure screen into a full manager: fetch and
display the org's units of measure, search them, create new ones (plan-gated),
edit them, and delete them (with cascade-aware 409 handling).

## What already exists (reused, not rebuilt)

- `units_of_measure` is already a plan-gated `CountedResource`; `useSubscriptionGate().guard("units_of_measure", …)` routes blocked users to the subscription gate.
- Types: `UnitOfMeasure`, `CreateUnitOfMeasureRequest` (`src/features/inventory/types.ts`).
- API: `fetchUnitsOfMeasure(orgId)`, `createUnitOfMeasure(orgId, payload)`.
- Query: `useUnitsOfMeasureQuery(orgId)` + key `inventoryKeys.unitsOfMeasure(orgId)`.
- Mutation: `useCreateUnitOfMeasureMutation`.
- Component: `CreateUomSheet` — **reused as-is** for create (helper copy kept).
- Schema: `createUomSchema` (`name` required, max 50; `abbreviation` optional, max 10) — reused for edit.
- Error mapping: `getErrorMessage` / `getFieldErrors` (`src/lib/api-error.ts`), the latter handling `non_field_errors`.
- List-screen pattern: `ItemCatalogScreen` (FlashList, module-scope search header, plan-gated `+`).
- Delete/confirm pattern: `LocationActionsSheet` (in-sheet two-step confirm, web-safe, no `Alert.alert`).

## Backend endpoints (from API reference)

Base: `/api/organizations/{org_id}/units-of-measure/` (trailing slashes required).

- **List** `GET …/` — query params `search` (case-insensitive substring on name or abbreviation), `page`, `page_size` (default 25, max 100). Paginated, ordered by name.
- **Create** `POST …/` — `{ name, abbreviation? }` → 201.
- **Update (partial)** `PATCH …/{id}/` — only changed fields → 200.
- **Delete** `DELETE …/{id}/` → 204; **409** if still referenced by other records.

Key error cases the UI must surface:
- **400 duplicate name** — validation error on `name` (unique per org).
- **400 plan limit** on create — `{ "non_field_errors": ["Your plan's unit of measure limit has been reached."] }`.
- **409 delete blocked** — `{ "detail": "Cannot delete: … still referenced …" }`.

## Decisions

- **Search:** server-side `?search=` param, debounced (~250ms), matching the endpoint.
- **Row actions:** tapping a row opens an edit bottom sheet; a **Delete** button inside it swaps to a cascade-aware confirm. One sheet, mirrors `EditItemScreen` + `LocationActionsSheet`.
- **Create:** reuse `CreateUomSheet` unchanged.

## Changes by file

### `src/features/inventory/api.ts`

- `fetchUnitsOfMeasure(orgId, search?)` — spread `search` into `params` only when non-empty; keep `page_size: 100`.
- `updateUnitOfMeasure(orgId, id, payload)` — `PATCH …/units-of-measure/{id}/`, returns `UnitOfMeasure`.
- `deleteUnitOfMeasure(orgId, id)` — `DELETE …/units-of-measure/{id}/`, returns `void`.

Add an `UpdateUnitOfMeasureRequest` type (`{ name?: string; abbreviation?: string }`) in `types.ts`.

### `src/features/inventory/queries.ts`

- `inventoryKeys.unitsOfMeasure(orgId, search?)` includes the search term so each term caches independently. When `search` is omitted/empty the key is unchanged from today, so existing callers (`ItemCatalogScreen`, pickers) keep the same cache entry.
- `useUnitsOfMeasureQuery(orgId, search = "")` threads `search` into key + `queryFn`.

### `src/features/inventory/mutations.ts`

- `useUpdateUnitOfMeasureMutation(orgId)` — PATCH; on success invalidate the `unitsOfMeasure` key **by prefix** (all search variants) so lists refetch.
- `useDeleteUnitOfMeasureMutation(orgId)` — DELETE; on success invalidate `unitsOfMeasure` by prefix **and** the subscription/entitlements key (usage drops). 409 surfaced via `getErrorMessage`.

### `src/features/inventory/screens/UnitsOfMeasureScreen.tsx` (new)

Mirrors `ItemCatalogScreen`:
- Centered `max-w-2xl` column, `FlashList`.
- Module-scope `ListHeader` with debounced search `TextInput` + result count (so the input keeps focus across keystrokes).
- Header-right `+` → `guard("units_of_measure", () => createSheetRef.current?.present())`.
- Row: UOM name + abbreviation; tap opens the edit sheet.
- Loading / error (with Try again) / empty (search-aware) states copied from the catalog screen.

### `src/features/inventory/components/EditUomSheet.tsx` (new)

- `BottomSheet` like `CreateUomSheet`; RHF + `createUomSchema`, pre-filled from the passed `uom`.
- Save → PATCH; on 400, map via `getFieldErrors` → `setError` (duplicate name → `name` field; `non_field_errors` inline).
- Bottom **Delete** button → in-sheet confirm (Cancel / Delete) per `LocationActionsSheet`; 409 message shown inline.
- Success (edit or delete) → dismiss + success toast. No `Alert.alert` (web-safe).

### `src/features/inventory/uom-delete-copy.ts` (new)

Short delete-warning constant (sibling to `location-delete-copy.ts`): a UOM can't be deleted while referenced by items, par-template lines, or stock.

### `src/app/(protected)/(tab2)/units-of-measure.tsx`

Thin route file rendering `<UnitsOfMeasureScreen />`.

## Error handling summary

| Case | Surface |
| --- | --- |
| 400 duplicate name (create/edit) | field error on `name` |
| 400 plan limit (create) | `non_field_errors` inline in `CreateUomSheet` (already handled) |
| 409 delete blocked | inline error in the confirm step, via `getErrorMessage` |
| Network / other | `getErrorMessage` inline; list error state has Try again |

## Testing

- Jest unit tests (matching `src/features/inventory/__tests__/`) for the new
  query-key shape and any payload/error-mapping logic.
- Manual E2E + final merge handled by the user, per standing workflow.

## Out of scope (YAGNI)

- Full pagination UI — UOMs are plan-limited; a single page of 100 covers every org.
- PUT (full replace) — PATCH covers all edit needs.
- A dedicated retrieve-one call — the list already carries every field.
