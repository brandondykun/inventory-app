# Unit-type levels on the frontend — design

_2026-07-07_

## Goal

The inventory API now splits unit types into two **levels**, `"top"` and
`"sub"`, and enforces that a unit's type matches its position in the tree: a
top-level unit (no parent) must use a `top` type; a sub-unit (has a parent) must
use a `sub` type. `unit_type` is now required when creating a unit.

Update the frontend so that:

1. The unit-type picker in each create flow only offers types of the correct
   level — `top` when adding a location, `sub` when adding a subdivision.
2. Creating a unit type inline sends the required `level`, auto-inherited from
   the flow the user is in.
3. API error messages actually surface to the user (a latent parsing bug means
   they currently don't).

The relevant backend endpoints:

- `GET /api/organizations/{orgId}/unit-types/?level=top|sub` — the new `?level=`
  filter; omitting it returns all types. Each row now carries `level`.
- `POST /api/organizations/{orgId}/unit-types/` — body must include `level`.
- `POST /api/organizations/{orgId}/units/` — `unit_type` is required and its
  level must match the unit's level.

## Scope

**In scope:** the two existing create flows (`CreateLocationScreen` → top-level,
`CreateSubdivisionScreen` → sub-unit), the shared `UnitForm`, the inline
`CreateUnitTypeSheet`, the data layer that feeds them, and the shared
error-message helper.

**Out of scope** (no UI exists for these today, and nothing regresses without
them):

- Unit-type management — editing/renaming/deleting a type, and the resulting
  409 (delete-in-use) / 400 (level-change-in-use) flows.
- An edit-inventory-unit screen and the fixed-level / can't-clear-type edit
  rules.
- Showing a level badge on list/detail cards.

These are noted here so a future spec can pick them up; the API rules for them
already exist server-side.

## Decisions

- **`level` is an _optional_ filter, not a required argument.** The
  `InventoryScreen` list is a flat mix of both levels — `/units/` with no
  `parent` param returns every unit in the org, top-level and sub-units
  together — and it resolves each row's type label (and search) from the types
  list. It therefore needs **all** types. The two create-form pickers need one
  level each. So the data layer supports "all" (omit `level`) and "one level"
  (pass `level`).
- **Level is threaded as an explicit `UnitForm` prop, not derived.** `UnitForm`
  doesn't currently know about `parent` (the subdivision screen passes `parent`
  straight to the mutation). Rather than plumb `parent` through the form just to
  infer level, each screen passes its `level` directly: `CreateLocationScreen`
  → `"top"`, `CreateSubdivisionScreen` → `"sub"`.
- **Inline type creation auto-inherits the picker's level.** When the user taps
  "Create a new type" from a level-filtered picker, the new type is created at
  that same level — no level toggle in the sheet. This keeps the inline flow
  fast and guarantees the new type is immediately selectable in the picker that
  spawned it (a wrong-level type would be invisible there). A short contextual
  note in the sheet states which level it will be.
- **Fold in the error-envelope fix.** Every API error is
  `{ error: { status_code, detail } }`, but `getErrorMessage` reads a top-level
  `detail`/field and so never reaches under `.error.detail` — today it returns a
  generic `"Request failed (400)."` for every validation error. Fixing it is
  required for the new `unit_type` level-mismatch / required messages to show,
  and improves error messaging app-wide.

## Files

- `src/features/inventory/types.ts` — add `UnitLevel`; add `level` to `UnitType`
  and `CreateUnitTypeRequest`.
- `src/features/inventory/api.ts` — `fetchUnitTypes(orgId, level?)` adds the
  `?level=` param when a level is passed.
- `src/features/inventory/queries.ts` — key + hook take an optional `level`.
- `src/features/inventory/mutations.ts` — `useCreateUnitTypeMutation` inserts
  into the level-specific cache and invalidates all level variants.
- `src/features/inventory/components/CreateUnitTypeSheet.tsx` — new `level`
  prop; include it in the payload; contextual note.
- `src/features/inventory/components/UnitForm.tsx` — new `level` prop; forward to
  the query and the sheet.
- `src/features/inventory/screens/CreateLocationScreen.tsx` — pass `level="top"`.
- `src/features/inventory/screens/CreateSubdivisionScreen.tsx` — pass
  `level="sub"`.
- `src/lib/api-error.ts` — unwrap the `{ error: { detail } }` envelope in
  `getErrorMessage`.

`UnitTypePicker` needs **no** change — it renders whatever list it is given.

## Data layer

### Types (`types.ts`)

```ts
export type UnitLevel = "top" | "sub";

export interface UnitType {
  id: string;
  name: string;
  description: string;
  level: UnitLevel; // new
}

export interface CreateUnitTypeRequest {
  name: string;
  description?: string;
  level: UnitLevel; // new — required by the API
}
```

### Fetch (`api.ts`)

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

### Query key + hook (`queries.ts`)

The key gains a level segment so the "all" list and each level-filtered list are
cached independently. Use a stable `"all"` sentinel when no level is passed:

```ts
unitTypes: (orgId: string, level?: UnitLevel) =>
  [...inventoryKeys.all, "unit-types", orgId, level ?? "all"] as const,
```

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

- `InventoryScreen` keeps calling `useUnitTypesQuery(orgId)` → the `"all"` list.
- `UnitForm` calls `useUnitTypesQuery(orgId, level)` → the level-filtered list.

### Create-type mutation (`mutations.ts`)

The optimistic insert must target the **level-specific** cache (that's the list
the spawning picker reads), deriving the level from the server response. Then
invalidate the whole `unit-types` subtree for the org so every variant — the two
level lists and the `"all"` list `InventoryScreen` holds — reconciles.

```ts
onSuccess: (created) => {
  const levelKey = inventoryKeys.unitTypes(orgId ?? "", created.level);
  queryClient.setQueryData<Paginated<UnitType>>(levelKey, (prev) =>
    prev
      ? { ...prev, count: prev.count + 1, results: [...prev.results, created] }
      : prev,
  );
  // Prefix match invalidates every level variant ("top", "sub", "all").
  queryClient.invalidateQueries({
    queryKey: [...inventoryKeys.all, "unit-types", orgId ?? ""],
  });
},
```

(TanStack Query invalidates by key prefix, so passing the key without the level
segment matches all three variants.)

## Create flows

### `UnitForm`

- Add `level: UnitLevel` to `UnitFormProps`.
- `useUnitTypesQuery(orgId, level)`.
- Pass `level` to `<CreateUnitTypeSheet level={level} … />`.
- `handleUnitTypeCreated` is unchanged: the newly created type is at the picker's
  level, so it appears in the filtered list and auto-select highlights a visible
  option.

### Screens

- `CreateLocationScreen` → `<UnitForm level="top" … />`.
- `CreateSubdivisionScreen` → `<UnitForm level="sub" … />` (it already carries a
  `parent`, which is what makes it a sub-unit on the create payload).

No change to the create-**unit** payloads themselves — both already send
`unit_type`, and now they send the correct level's type because the picker only
offered that level.

### `CreateUnitTypeSheet`

- Add `level: UnitLevel` to the props.
- Include it in the mutation payload:

  ```ts
  createMutation.mutate({
    name: values.name.trim(),
    level, // from props
    ...(description ? { description } : {}),
  });
  ```

- Add a short contextual line so the user knows what they're making, e.g.
  subtitle copy of the form:
  - `top` → "This type will be available for top-level locations."
  - `sub` → "This type will be available for subdivisions."

  The form schema (`createUnitTypeSchema`) is **unchanged** — `level` comes from
  props, not user input.

## Error handling (`api-error.ts`)

Unwrap the envelope before the existing extraction logic. The unwrapped `detail`
is the original DRF payload, which is one of: a string, `{ detail: "…" }`
(409/403), a field dict `{ field: ["…"] }` (400 validation), or `{
non_field_errors: ["…"] }`.

```ts
const raw = error.response.data;
// Unwrap the `{ error: { status_code, detail } }` envelope when present;
// otherwise fall back to the raw body (defensive — some responses may not be
// wrapped).
const data =
  raw && typeof raw === "object" && "error" in raw
    ? (raw as { error?: { detail?: unknown } }).error?.detail
    : raw;

if (typeof data === "string") return data;
if (data && typeof data === "object") {
  const record = data as Record<string, unknown>;
  if (typeof record.detail === "string") return record.detail;
  const first = Object.values(record)[0];
  if (Array.isArray(first) && typeof first[0] === "string") return first[0];
  if (typeof first === "string") return first;
}
return `Request failed (${error.response.status}).`;
```

The no-`response` (network/timeout) branch and `isAuthError` are unchanged.

## Testing / verification

- **Type-check + lint** pass.
- **Create-location picker** shows only `top` types (Vehicle, Room, Storage
  room, Storage cage by default); **create-subdivision picker** shows only `sub`
  types (Shelf, Drawer, Bin, Cabinet, Section).
- **Inline create** from the subdivision picker yields a `sub` type that appears
  and auto-selects immediately; the created location/subdivision saves.
- **Error surfacing:** a forced validation error (e.g. a duplicate type name)
  shows the API's field message, not "Request failed (400)."
- **InventoryScreen** still labels rows of both levels correctly and search by
  type name still matches sub-units.

## Note flagged during design

`/units/` with no `parent` returns a flat mix of top-level and sub-units, so the
"Inventory" list currently shows nested sub-units alongside locations. This is
pre-existing and out of scope here, but may be a product surprise worth a
separate look.
