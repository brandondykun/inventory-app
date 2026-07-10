# Par Template Manager — design

**Date:** 2026-07-09
**Status:** Approved; reworked to the root + scope model (see Revision below)
**Repos touched:** `api` (Django/DRF) and `app` (Expo/React Native)

## Goal

Turn `CreateParTemplateScreen` from a static empty-state placeholder into a par
template **manager** for one inventory unit ("location"):

- Show the par items scoped to this unit. If it has none, show the empty state.
- List its items with the ability to **edit min/par**, **add items**, and
  **remove items**.
- Match the provided "Par Levels" design (item name + MIN/PAR steppers). A single
  header **Save** commits all min/par edits at once.

## Revision (2026-07-09): root + scope model

Investigation of `apps/inventory` corrected the data model, which reshaped the
design:

- A `ParTemplate` is a `OneToOne` on a **top-level** unit (`related_name="par_template"`).
  A sub-unit **never owns** a template. Attempting to create one on a sub-unit
  returns 400 ("A par template can only be owned by a top-level unit").
- Par lines for **any** unit (top-level or sub-unit) live on that unit's
  **top-level root's** template, each line tagged with `scope_unit = <the unit>`.
  This is exactly what the existing stock "setup shortcut" does
  (`_upsert_par_line` in `views.py`): `root = unit.root`, `get_or_create` the
  root's template, then create a line with `scope_unit = unit`.

**Agreed rule:** every unit's par screen shows **only the lines whose
`scope_unit` is that unit**, on the root's template. This makes the screen behave
identically for top-level units and sub-units, and removes the explicit "create
template" step — adding the first item auto-creates the root's template
server-side.

## Scope decisions (agreed)

- **Save model:** one header **Save**, batched. Steppers edit local state; Save
  PATCHes every changed line. Add/remove apply immediately (discrete actions).
- **On-hand:** **omitted** for now (the "On hand N" line from the mockup).
- **Copy from another location:** **deferred**. The empty-state button stays but
  shows a "coming soon" toast.
- **Scope visibility:** each unit shows only its own scoped lines (above).

## API changes (`api/apps/inventory/`) — the contract the app targets

### 1. Expand line output (names) — `serializers.py`

Add read-only nested companions to `ParTemplateItemSerializer`, leaving the
writable PK fields (`item`, `unit_of_measure`) untouched so writes are
unaffected:

```python
item_detail = ItemSerializer(source="item", read_only=True)
unit_of_measure_detail = UnitOfMeasureSerializer(source="unit_of_measure", read_only=True)
```

Add both to `Meta.fields` and `read_only_fields`. Additive to every response that
uses this serializer (the nested `lines` on `ParTemplateDetailSerializer`).

### 2. Unit-scoped read endpoint (root-aware)

```
GET /api/organizations/{org_id}/units/{unit_id}/par-template/
  200 -> ParTemplateDetail for the unit's TOP-LEVEL ROOT (lines expanded per #1)
  404 -> the root has no par template yet
```

- Resolve `root = unit.root`; return `root.par_template` (or 404 if absent).
- Lines: return the root template's lines. The app filters to
  `scope_unit == unit_id` client-side, so the endpoint may return all lines or
  pre-filter to the requested unit — either is fine (pre-filtering is a nice
  efficiency; if so, still include `scope_unit` on each line).
- `select_related`/`prefetch_related` the lines' `item` + `unit_of_measure`.

### 3. Unit-scoped line create (auto-creates the root template)

```
POST /api/organizations/{org_id}/units/{unit_id}/par-lines/
  body: { item, par_quantity, min_quantity?, unit_of_measure }   # no scope_unit
  201 -> the created ParTemplateItem (expanded per #1)
```

Mirror `_upsert_par_line`, decoupled from stock: `root = unit.root`;
`get_or_create` the root's `ParTemplate`; create a `ParTemplateItem` with
`scope_unit = unit` and the body fields. Reuse the existing `ParTemplateItem`
validation (org membership, `min ≤ par`, unique `(template, item, scope_unit)`).
`scope_unit` is derived from the URL, **not** the body.

### 4. Update / delete lines (existing endpoints, unchanged)

`PATCH`/`DELETE /api/organizations/{org_id}/par-templates/{template_id}/lines/{id}/`.
The app has the root `template_id` from the read in #2 and the line id from the
line, so these need no change.

### Docs + tests (per the `api-documentation` skill)

`@extend_schema` for #2 and #3 (summaries, 200/201/400/403/404, tag
`Inventory: Par Templates`) plus schema tests. Endpoint tests: root resolution
from a sub-unit, auto-create on first line, `scope_unit` correctness, expanded
fields, `min ≤ par`, duplicate rejection.

The standalone `POST /par-templates/` (top-level create) still exists but the app
no longer uses it for this flow.

## App changes (`app/src/features/inventory/`)

### types.ts

`ParTemplate`, `ParTemplateDetail` (root template + all its `lines`),
`ParTemplateLine` (with `item_detail` / `unit_of_measure_detail` + `scope_unit`),
and `CreateParLineRequest` = `{ item, par_quantity, min_quantity?, unit_of_measure }`
(**no** `scope_unit` — derived server-side).

### api.ts

- `fetchUnitParTemplate(orgId, unitId): Promise<ParTemplateDetail | null>` — GET
  #2; **404 → `null`** so "no template" is a normal empty state.
- `createParLineForUnit(orgId, unitId, payload)` — POST #3.
- `updateParLine(orgId, templateId, lineId, payload)` / `deleteParLine(...)` — #4.

### queries.ts / mutations.ts

- `useUnitParTemplateQuery(orgId, unitId)`.
- `useCreateParLineMutation(orgId, unitId)`, `useUpdateParLineMutation(orgId, unitId, templateId)`,
  `useDeleteParLineMutation(orgId, unitId, templateId)` — each invalidates
  `unitParTemplate(orgId, unitId)` + the org overview tree.

### Components / screens

- **`CreateParTemplateScreen`** (container) — fetches the unit's (root) template,
  computes `lines = data.lines.filter(scope_unit === unitId)`. Spinner / error+retry /
  **empty state** (no data OR zero scoped lines) / **manager** (≥1 scoped line).
- **`ParTemplateEmptyState`** — explainer; "Add your first item" → the add screen
  (no create step; the POST auto-creates the root template). "Copy…" → toast.
- **`ParTemplateManager`** — "Par Levels" list of the scoped lines, header **Save**
  (batched via `diffParLines`), per-row remove, "Add item".
- **`ParLineRow`** + **`QuantityStepper`** — MIN (amber) / PAR steppers.
- **`AddParLineForm`** + **`AddParItemScreen`** (route `locations/add-par-item`,
  params `{ id, name }`) — reuse `ItemPicker`/`UomPicker`; submit via
  `createParLineForUnit`.

### Batched Save flow

Manager seeds a working copy `{ [lineId]: { min, par } }` from the scoped lines;
dirty = differs from server. Header Save (disabled unless dirty) `Promise.all`s
`updateParLine` per changed line, then invalidates. Working copy reseeds when the
server lines change (adjust-state-during-render on a line-id+updated_at
signature). Mirrors server validation (`min ≤ par`, both `≥ 0`).

## Edge cases

- **Sub-units now work** — the whole point of the revision. No gating needed.
- **Decimals.** DRF decimal strings; steppers parse→step by 1→stringify;
  whole numbers display without trailing decimals (`formatQuantity`).
- **Duplicate item in the same scope.** Server rejects `(template, item, scope_unit)`
  with 400 — surfaced in the add form via `getErrorMessage`.
- **Sibling scopes.** The read returns the root template's full line set; the
  screen filters to its own `scope_unit`, so sibling units' lines never show.

## Out of scope (follow-ups)

- Copy par template from another unit (preview/apply flow).
- On-hand per line.
- Editing template name/description or `is_active` from this screen.
