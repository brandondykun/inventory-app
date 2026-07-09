# Par Template Manager — design

**Date:** 2026-07-09
**Status:** Approved pending spec review
**Repos touched:** `api` (Django/DRF) and `app` (Expo/React Native)

## Goal

Turn `CreateParTemplateScreen` from a static empty-state placeholder into a par
template **manager** for one inventory unit ("location"):

- Fetch the unit's par template. If none exists, show the current empty state.
- If it exists, list its items with the ability to **edit min/par**, **add
  items**, and **remove items**.
- Match the provided "Par Levels" design (item name + MIN/PAR steppers). A single
  header **Save** commits all min/par edits at once.

## Scope decisions (agreed)

- **Save model:** one header **Save**, batched. Steppers edit local state; Save
  PATCHes every changed line. Add/remove apply immediately (discrete actions).
- **On-hand:** **omitted** for now (the "On hand N" line from the mockup). Can be
  added later by joining the unit overview.
- **Copy from another location:** **deferred** to a follow-up. The empty-state
  button stays but is disabled/"coming soon". (A full copy-par preview/apply API
  already exists for that future work.)

## Why the API must change

Two hard gaps in the current API, confirmed in `apps/inventory`:

1. **The app cannot locate a unit's template.** `par_template` is not on the
   `InventoryUnitSerializer` or the unit overview, and
   `ParTemplateListCreateView` filters only by `is_active` (no `unit` filter).
   `ParTemplate.unit` is a `OneToOneField(related_name="par_template")` — exactly
   one template per top-level unit.
2. **Lines carry only UUIDs.** `ParTemplateItemSerializer` returns `item` and
   `unit_of_measure` as ids, with no name — so the list can't render item names.

Both are fixed with small, additive (non-breaking) API changes.

## API changes (`api/apps/inventory/`)

### 1. Expand line output (names) — `serializers.py`

Add read-only nested companions to `ParTemplateItemSerializer`, leaving the
writable PK fields (`item`, `unit_of_measure`) untouched so POST/PATCH are
unaffected:

```python
item_detail = ItemSerializer(source="item", read_only=True)
unit_of_measure_detail = UnitOfMeasureSerializer(source="unit_of_measure", read_only=True)
```

Add both to `Meta.fields` and `read_only_fields`. Purely additive to every
response that uses this serializer (the lines endpoints and the nested
`lines` on `ParTemplateDetailSerializer`).

### 2. Nested read endpoint (locate template)

New **read-only** endpoint returning the unit's template with expanded lines, or
404 when the unit has none:

```
GET /api/organizations/{org_id}/units/{unit_id}/par-template/
  200 -> ParTemplateDetail (with lines[], each line expanded per change 1)
  404 -> unit has no par template
```

- **View:** `UnitParTemplateView(_UnitScopedMixin, generics.RetrieveAPIView)`
  with `serializer_class = ParTemplateDetailSerializer`. `get_object()` fetches
  the org-scoped unit (`get_object_or_404`), then returns
  `unit.par_template`, raising `Http404` on
  `ParTemplate.DoesNotExist`. Use `select_related`/`prefetch_related` on the
  lines' `item` and `unit_of_measure` to avoid N+1.
- **URL** (`urls.py`): `organizations/<uuid:org_id>/units/<uuid:unit_id>/par-template/`,
  name `unit-par-template`.
- **Schema** (`schema.py`): add a `UNIT_PAR_TEMPLATE_SCHEMA` via
  `extend_schema_view`, mirroring `UNIT_OVERVIEW_SCHEMA` (200 =
  `ParTemplateDetail`, 404 documented), tagged `Inventory: Par Templates`.

### 3. Tests (`apps/inventory/tests`)

- Nested endpoint: 200 returns the template with its lines and `item_detail`;
  404 when the unit has no template; 403/404 org-scoping behaves like siblings.
- Expanded fields present on the existing lines list/detail responses.
- Existing line create/update still accept `item`/`unit_of_measure` by id
  (regression guard for the additive change).

The `app` uses hand-written types (no OpenAPI codegen), so no generation step —
types are updated by hand (below).

## App changes (`app/src/features/inventory/`)

### types.ts

```ts
// Minimal expanded refs (only what the UI needs from the nested objects)
interface ParLineItemRef { id: string; name: string; sku: string; }
// UomRef already exists (id, abbreviation, name)

interface ParTemplateLine {
  id: string;                       // line id — needed for PATCH/DELETE
  item: string;                     // item UUID (write)
  item_detail: ParLineItemRef;      // expanded (read)
  par_quantity: string;             // DRF decimal string
  min_quantity: string | null;
  unit_of_measure: string;          // UoM UUID (write)
  unit_of_measure_detail: UomRef;   // expanded (read)
  scope_unit: string;               // unit UUID the line is scoped to
  created_at: string;
  updated_at: string;
}
interface ParTemplate { id; unit; name; description; is_active; created_at; updated_at }
interface ParTemplateDetail extends ParTemplate { lines: ParTemplateLine[] }

interface CreateParTemplateRequest { unit: string; name: string; description?: string; is_active?: boolean }
interface CreateParLineRequest { item: string; par_quantity: string; min_quantity?: string | null; unit_of_measure: string; scope_unit: string }
interface UpdateParLineRequest { par_quantity?: string; min_quantity?: string | null }
```

### api.ts

- `fetchUnitParTemplate(orgId, unitId): Promise<ParTemplateDetail | null>` — GET
  the nested endpoint; **catch 404 and return `null`** so "no template" is a
  normal state, not a query error.
- `createParTemplate(orgId, payload): Promise<ParTemplate>` — POST
  `/par-templates/`.
- `createParLine(orgId, templateId, payload): Promise<ParTemplateLine>` — POST
  `/par-templates/{templateId}/lines/`.
- `updateParLine(orgId, templateId, lineId, payload): Promise<ParTemplateLine>` —
  PATCH `.../lines/{lineId}/`.
- `deleteParLine(orgId, templateId, lineId): Promise<void>` — DELETE.

### queries.ts

- Key: `unitParTemplate(orgId, unitId)`.
- `useUnitParTemplateQuery(orgId, unitId)` — enabled once both ids known.

### mutations.ts

- `useCreateParTemplate(orgId, unitId)`, `useCreateParLine(orgId, unitId, templateId)`,
  `useUpdateParLine(orgId, unitId, templateId)`, `useDeleteParLine(orgId, unitId, templateId)`.
- Each invalidates `unitParTemplate(orgId, unitId)`; add/remove also invalidate
  the org overview tree (below-par counts roll up), matching the existing
  stock-adjustment mutation.

### Components / screens

- **`CreateParTemplateScreen.tsx`** (container) — `useUnitParTemplateQuery`.
  `isPending` → spinner; `isError` → message + retry (like `LocationDetailScreen`);
  `data === null` → `ParTemplateEmptyState`; `data` → `ParTemplateManager`.
- **`ParTemplateEmptyState.tsx`** — the current empty UI, extracted.
  "Add your first item" → `useCreateParTemplate` (name defaults to the unit name),
  which flips the query to a populated template; then opens the add-item sheet.
  "Copy from another location" → disabled / "coming soon".
- **`ParTemplateManager.tsx`** — header **Save** (batched), a list of
  `ParLineRow`, an "Add item" button, and the add sheet.
- **`ParLineRow.tsx`** — `item_detail.name` + UoM abbreviation, MIN stepper, PAR
  stepper, remove (trash) button (confirm before delete).
- **`ui/QuantityStepper.tsx`** — `– value +` control, decimal-string aware, floor
  0. New shared UI component (none exists).
- **`AddParItemSheet.tsx`** — reuses `ItemPicker` (and `UomPicker` when the picked
  item has no `default_unit_of_measure`) with par (required) / min (optional)
  inputs; `scope_unit` = this unit id; calls `createParLine`.

### Batched Save flow

Manager holds a working copy `{ [lineId]: { min: string; par: string } }` seeded
from the query data. A line is **dirty** when its working values differ from the
server line. Header Save is disabled unless something is dirty and not currently
saving. On press: `Promise.all` of `updateParLine` for each dirty line, then
invalidate the template query (reseeds the working copy). Failures surface via
`getErrorMessage`. Client mirrors server validation: `min ≤ par`, both `≥ 0`.

## Edge cases

- **Sub-units.** Only top-level units can own a template (server enforces).
  Reached on a sub-unit, `createParTemplate` returns 400 ("only a top-level
  unit") — surface that error via `getErrorMessage`. (Gating the entry point to
  top-level units is a possible follow-up.)
- **Decimals.** Quantities are DRF decimal strings; steppers parse to number,
  step by 1, send back as string. Display whole numbers without trailing
  decimals.
- **Duplicate item.** Server rejects a duplicate `(template, item, scope_unit)`
  with 400 — surfaced in the add sheet via `getErrorMessage`.
- **Zero-line template.** Right after "Add your first item" the template exists
  with `lines: []`. The manager must render this gracefully (empty list with the
  "Add item" affordance prominent) rather than blank.

## Out of scope (follow-ups)

- Copy par template from another unit (preview/apply flow).
- Showing on-hand per line.
- Editing template name/description or `is_active` from this screen.
- Per-sub-unit scoping UI (all new lines scope to the unit itself).
