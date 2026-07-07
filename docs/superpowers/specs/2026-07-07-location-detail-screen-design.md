# Location detail screen — design

_2026-07-07_

## Goal

Replace the placeholder at `src/app/(protected)/(tab1)/locations/[id].tsx` with a
real screen that shows one inventory unit ("location") — its items and its
sub-units — and lets the user drill into sub-units and create new ones.

The screen is a **recursive, single-level browser**: it renders the items held
_directly_ in the unit named by the route `id`, plus link cards to that unit's
direct child units. Tapping a child card navigates to the same screen one level
down (`/locations/[childId]`), so a top-level location and a nested cabinet use
the identical screen.

## Decisions

- **Single level, not whole-subtree.** The body shows only this unit's direct
  items and its direct children. No cross-subtree flattening or per-sub-unit
  section grouping.
- **Header shows subtree rollups.** So a user never has to explore into
  sub-units to learn something is wrong, the header counts **all** items in the
  unit's subtree (itself + every descendant) and how many are below par anywhere
  beneath it. This rule applies at every level (viewing a sub-unit shows _its_
  subtree rollup).
- **Sub-unit cards surface below-par.** Each child card shows the child's
  _direct_ item count, its _direct_ sub-unit count, and a below-par badge
  reflecting that child's whole subtree — so the user follows flagged cards down
  to locate below-par items.
- **Item row = on-hand / par + below-par badge.** Each item shows on-hand,
  its par (denominator) when a par line exists, the unit-of-measure
  abbreviation, and a "Below par" badge. Items with a par line but no stock show
  `0/par`; items with stock but no par show just the on-hand number.
- **"Below par" comes from alerts.** An active `LOW_QUANTITY` `Alert` is the
  canonical below-par signal (see `apps/inventory/alerts.py`): it sums subtree
  on-hand against the par line's `min_quantity` (falling back to `par_quantity`),
  is recomputed on every stock change and by a daily sweep, and is keyed by
  `(scope_unit, item)`. The screen reads alerts rather than recomputing a
  threshold, staying consistent with the existing `UnitAlertSummaryView`.
- **Sub-items are collapsible containers.** An item that has child items
  (`Item.parent`) present in the same list renders as a collapsible row showing
  "N sub-items"; its children render as nested `X/Y` rows. A container item's own
  on-hand/par is not shown (matches the "Airway Kit" mockup).
- **Items are read-only this slice.** Tapping a kit toggles expand/collapse;
  tapping a leaf item does nothing yet. Counting/updating quantities is a later
  slice (submissions).
- **New aggregated backend endpoint.** One purpose-built read endpoint returns
  everything the screen needs in a single round trip; existing serializers return
  only FK UUIDs and would force many client-side joins.
- **Build the create-subdivision flow now.** The empty state's "Create a
  subdivision" CTA is fully wired; "Add items" is a placeholder this slice.

## Backend — new overview endpoint

`GET /api/organizations/<org_id>/units/<unit_id>/overview/`

Named `overview` to avoid confusion with the existing
`InventoryUnitDetailView` at `/units/<uuid:pk>/` (Retrieve/Update/Destroy).
Org-scoped and membership-gated like the other unit endpoints (reuses
`_UnitScopedMixin` so a foreign-org unit 404s).

### Response shape

```jsonc
{
  "id": "…",
  "name": "Medic 1",
  "description": "…",
  "unit_type": { "id": "…", "name": "ALS Ambulance" },   // or null
  "parent": "…",                                          // parent unit UUID or null
  "subtree_item_count": 48,          // distinct (unit,item) positions in subtree
  "subtree_below_par_count": 2,      // active low-qty alerts in subtree
  "children": [
    {
      "id": "…",
      "name": "Airway Cabinet",
      "unit_type": { "id": "…", "name": "Cabinet" },      // or null
      "direct_item_count": 5,        // distinct items with stock or par in this child
      "direct_subunit_count": 2,     // this child's direct children
      "below_par_count": 1           // active low-qty alerts in this child's subtree
    }
  ],
  "items": [
    {
      "id": "…",                     // Item UUID
      "name": "Airway Kit",
      "sku": "…",
      "description": "…",
      "tracks_expiration": false,
      "on_hand": "2",                // decimal string; this unit's direct on-hand
      "par": "10",                   // decimal string, or null (no par line here)
      "min": "4",                    // decimal string, or null
      "unit_of_measure": { "id": "…", "abbreviation": "box", "name": "Box" }, // or null
      "nearest_expiration": null,    // soonest lot expiry (ISO date) or null
      "below_par": false,
      "children": [ /* same item shape, nested by Item.parent */ ]
    }
  ]
}
```

### Semantics (the joins this endpoint owns)

- **"Items in a unit"** = the **union** of items that have a `StockLot` in that
  unit and items with a `ParTemplateItem` whose `scope_unit` is that unit. This
  keeps a par'd-but-empty item visible as `0/par`.
- **`on_hand`** = `Sum(StockLot.quantity)` for `(unit, item)` (this unit's direct
  lots), `0` when only a par line exists.
- **`par` / `min`** = `par_quantity` / `min_quantity` from the par line where
  `scope_unit = this unit` (its root's `par_template`), `null` when none.
- **`unit_of_measure`** = the par line's UoM if present, else the item's default,
  else a stock lot's UoM.
- **`nearest_expiration`** = `min(expiration_date)` across the unit+item lots
  (expiration-tracked items only).
- **`below_par`** (per item row) = an active `LOW_QUANTITY` alert exists for
  `(unit, item)`. **`below_par_count` / `subtree_below_par_count`** = count of
  active `LOW_QUANTITY` alerts with `unit_id in <scope>.subtree_ids()` — the same
  computation as `UnitAlertSummaryView`.
- **Sub-item nesting**: build a tree from the unit's item union by `Item.parent`.
  A row is top-level when its parent is `None` or its parent is not in the union;
  otherwise it nests under that parent. (v1 assumes a single level of nesting,
  matching the mockup, but the structure is recursive.)
- **`subtree_item_count`** = number of distinct `(unit, item)` positions across
  `unit.subtree_ids()` (union of stock and par positions) — "everything you'd see
  visiting every unit." **`direct_item_count`** (per child) = the same union but
  for that child alone. **`direct_subunit_count`** = `child.children.count()`.

### Backend files

- `apps/inventory/services.py` — `build_unit_overview(unit) -> dict` holds the
  aggregation (subtree ids, alert counts, per-unit item unions, item tree).
- `apps/inventory/views.py` — `UnitOverviewView(_UnitScopedMixin,
  generics.GenericAPIView)` with a `get` that returns `Response(build_unit_overview(unit))`
  (plain dict, like `UnitAlertSummaryView` / `ParCopyPreviewView`).
- `apps/inventory/urls.py` — `units/<uuid:unit_id>/overview/`.
- `apps/inventory/schema.py` — `UNIT_OVERVIEW_SCHEMA` decorator, matching the
  file's drf-spectacular convention.
- `apps/inventory/tests/` — cover the union rule, `0/par` visibility, nesting,
  and that below-par counts match seeded alerts.

### Performance

The aggregation is a handful of queries over a bounded subtree (an ambulance has
a few cabinets). `subtree_ids()` recurses node-by-node (N+1) but the trees are
small; a recursive-CTE optimization is possible later and is out of scope. Use
`select_related("item", "unit_of_measure")` on the stock/par queries and gather
`(unit_id, item_id)` pairs in as few queries as possible.

## Frontend — data layer

- `features/inventory/types.ts` — add `UnitOverview`, `SubUnitSummary`,
  `OverviewItem` (decimals typed as `string`, matching DRF), and extend
  `CreateInventoryUnitRequest` with an optional `parent?: string`.
- `features/inventory/api.ts` — `fetchUnitOverview(orgId, unitId): Promise<UnitOverview>`
  → `GET /api/organizations/{orgId}/units/{unitId}/overview/`.
- `features/inventory/queries.ts` — add
  `inventoryKeys.overview(orgId, unitId)` and
  `useUnitOverviewQuery(orgId, unitId)` (a plain `useQuery`, not paginated — a
  unit's payload is bounded; `enabled: !!orgId && !!unitId`).

## Frontend — screen & components

- `src/app/(protected)/(tab1)/locations/[id].tsx` — thin re-export of the
  feature screen (mirrors `create.tsx` / `index.tsx`).
- `features/inventory/screens/LocationDetailScreen.tsx` — reads `id` via
  `useLocalSearchParams`, `orgId` via `useActiveOrganization`, drives the query,
  renders header + list, and owns collapse state (a `Set<string>` of expanded
  kit item ids).
- Components under `features/inventory/components/`:
  - `LocationDetailHeader` — unit name (native stack title can also carry it),
    unit-type label, `subtree_item_count`, and a below-par pill when
    `subtree_below_par_count > 0`.
  - `SubUnitCard` — `<Link href={{ pathname: "/locations/[id]", params: { id } }}>`
    wrapping a themed pressable row: name, "{n} items · {m} sub-units", and a
    below-par badge when `below_par_count > 0`.
  - `ItemRow` — leaf item: name, subtitle (nearest expiration for
    expiration-tracked items, else sku/description), right-aligned `on_hand/par`
    (or just `on_hand`) with the UoM abbreviation, and a "Below par" badge.
  - `KitRow` — container item: name, "{n} sub-items", a chevron, toggles
    expand/collapse; its children render as indented `ItemRow`s.
  - `LocationDetailEmpty` — shown when there are no items and no children.

### Rendering

Use **`FlashList` over a flattened, discriminated row model** — matching the
existing `InventoryScreen` — rather than nested maps, so long item lists stay
smooth:

```ts
type Row =
  | { kind: "subunit"; data: SubUnitSummary }
  | { kind: "item"; data: OverviewItem }            // leaf or kit header
  | { kind: "subitem"; data: OverviewItem; parentId: string };
```

A memoized builder emits sub-unit rows first, then item rows; a kit's `subitem`
rows are appended only when its id is in the expanded set (collapsing filters
them out). Header via `ListHeaderComponent`, empty state via
`ListEmptyComponent`, pending/error states mirror `InventoryScreen`
(`getErrorMessage`, retry). Theming uses the semantic classes (`bg-card`,
`border-border`, `text-muted`, `text-warning`) and `useThemeColors()` for icon
colors.

### Empty state

`LocationDetailEmpty` shows the explanatory prompt plus two buttons:

- **Create a subdivision** → navigates to the create-subdivision route with this
  unit as `parent` (fully wired, below).
- **Add items** → placeholder this slice: a "coming soon" toast via `useToast()`.

An affordance to add a subdivision is also available when the unit is _not_
empty (e.g. a header/nav "+"), so growth doesn't require emptying the unit
first.

## Frontend — create-subdivision flow

A subdivision is just an `InventoryUnit` with `parent` set; the backend already
enforces the per-plan subdivisions cap (`InventoryUnitSerializer.validate` /
`can_add_subdivision`). Reuse the create-location machinery:

- `src/app/(protected)/(tab1)/locations/create-subdivision.tsx` — thin
  re-export; reads a `parent` (and `parentName`) route param via
  `useLocalSearchParams`.
- Extract the shared form body from `CreateLocationScreen` into a reusable
  `UnitForm` (unit-type picker + inline `CreateUnitTypeSheet`, name,
  description, submit) parameterized by intro copy, submit label, and an
  `onSubmit(values)`. `CreateLocationScreen` and a new
  `CreateSubdivisionScreen` both render it. If extraction proves noisy,
  fall back to a focused copy — but prefer sharing.
- `createInventoryUnit` already POSTs an arbitrary payload; pass
  `parent: <parentId>`.
- Extend `useCreateInventoryUnitMutation` so that, on success, it invalidates
  the units list **and** — when the created unit has a `parent` — that parent's
  `inventoryKeys.overview(orgId, parentId)`, so the new sub-unit card and the
  updated counts appear on return.
- Success: toast + `router.back()` to the detail screen (which refetches via the
  invalidation).

## Cross-platform

The detail screen is a `FlashList` in a `flex-1 bg-background` container with
safe-area bottom padding — the same web-safe structure as `InventoryScreen`.
`CreateSubdivisionScreen` inherits `CreateLocationScreen`'s
`ScrollView` + `automaticallyAdjustKeyboardInsets` + bounded `max-w-md` column
and the app-wide `BottomSheet`. No native-only APIs, shadows-as-layout, or
fixed pixel heights.

## Out of scope

- Counting or updating item quantities inline (submissions).
- An "Add items" screen (placeholder CTA only).
- Editing or deleting a unit from this screen.
- Whole-subtree counts on sub-unit cards (direct only, by decision).
- Recursive-CTE optimization of subtree aggregation.
