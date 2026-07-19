# Plan Resource Caps — Frontend Design

**Date:** 2026-07-18
**Status:** Approved, ready for implementation plan

## Context

The backend added per-plan limits to several resources. Writes that exceed a cap
are rejected with HTTP 400 and the standard envelope
`{ error: { status_code, detail: { <key>: ["…message…"] } } }`, where `<key>` is
usually `non_field_errors` but is sometimes `unit`/`parent`/`organization`.

The `GET /api/organizations/{org}/subscription/` endpoint now returns expanded
`limits` and `usage` objects (see below).

### What the frontend already handles (no work needed)

- **Error surfacing.** `src/lib/api-error.ts` `getErrorMessage` unwraps the
  envelope and returns the first field-array message regardless of its key. Every
  newly-gated create flow already renders it: `CreateUomSheet`,
  `CreateUnitTypeSheet`, `AddParLineForm`, `StockAdjustSheet` (and the existing
  item/location flows). So the new 400s — including the `unit`-keyed messages and
  the submit "…these items would exceed…" message — already display correctly.
- **Value-only backend changes.** Catalog items cap raised (Free 100 / Pro 1300)
  and Pro subdivisions tightened to 25 are server-side value changes with
  unchanged endpoints/messages — nothing to do.

### Not built in the frontend yet (out of scope now)

- The count-submission `/units/{unit}/submissions/{pk}/submit/` flow.
- Location `/units/{unit}/duplicate/`.

When those features are built, their create/action flows must route errors
through `getErrorMessage` like every other mutation; no special handling is
required for the caps.

## Decision

Bring the two new **org-wide** caps to parity with `locations`/`items`
(full-screen upgrade gate before the create sheet) and align the `Subscription`
types with the new API shape. The per-unit `items_per_unit` cap is enforced
reactively by the server 400 (already displayed); it is not pre-flight gated
because there is no org-wide usage count for it.

## New API shape

`limits` (7 keys, `null` = unlimited):
`locations, items, members, subdivisions, items_per_unit, units_of_measure, unit_types`

`usage` (5 keys): `locations, items, members, units_of_measure, unit_types`

`subdivisions` and `items_per_unit` are **limit-only** (per-unit / per-location
caps, no org-wide usage entry).

## Changes

### 1. Types — `src/features/organizations/types.ts`

Split "has usage" from "has a limit":

- `CountedResource` (has a `usage` entry):
  `"locations" | "items" | "members" | "units_of_measure" | "unit_types"`
- `LimitedResource` (has a `limits` entry): the above **plus**
  `"subdivisions" | "items_per_unit"`

`Subscription.limits: Record<LimitedResource, number | null>` (7 keys);
`Subscription.usage: Record<CountedResource, number>` (5 keys). Update the
doc-comments to reflect that both `subdivisions` and `items_per_unit` are
limit-only.

No change needed in `entitlements.ts` or `hooks.ts`: they are generic over
`CountedResource`, so `canAddResource`/`isAtLimit`/`remaining` cover the new
counted resources automatically.

### 2. Gate copy — `src/features/organizations/subscription-gate-copy.ts`

Add `DEFAULTS` entries for `units_of_measure` and `unit_types` (title + body, in
the existing voice), e.g.:

- `units_of_measure`: "Unit-of-measure limit reached" / "You've reached the
  number of units of measure your plan allows. Upgrade to add more."
- `unit_types`: "Unit-type limit reached" / "You've reached the number of unit
  types your plan allows. Upgrade to add more."

Use the canonical nomenclature terms when finalizing copy.

### 3. Gate screen — `src/app/subscription-gate.tsx`

Add `"units_of_measure"` and `"unit_types"` to the `COUNTED_RESOURCES` array so
the `resource` param validator (`isCountedResource`) accepts them. The usage
display (`usage[resource] of limits[resource]`) already works generically.

### 4. Pre-flight guards (two call sites)

Mirror the established `ItemPicker.openCreate` pattern (`guard(resource, cb)`):

- `src/features/inventory/components/UomPicker.tsx` — wrap the `openCreate` body
  in `guard("units_of_measure", () => { … })`.
- `src/features/inventory/components/UnitForm.tsx` — wrap the unit-type create
  trigger in `guard("unit_types", () => { … })`.

Both use `useSubscriptionGate()`. A blocked user is routed to the full-screen
gate and the create sheet never opens.

### 5. Cache invalidation — `src/features/inventory/mutations.ts`

`useCreateUnitOfMeasureMutation` and `useCreateUnitTypeMutation` do not currently
invalidate the subscription query, so their usage counts would go stale and the
new pre-flight gate could misfire (allow past the limit, or block early). Add
`queryClient.invalidateQueries({ queryKey: organizationKeys.subscription(orgId ?? "") })`
to both `onSuccess` handlers — the same pattern `useCreateItemMutation` and
`useCreateInventoryUnitMutation` (top-level) already use.

### 6. Tests

- `src/features/organizations/__tests__/entitlements.test.ts` — extend the
  `Subscription` fixtures with the new `limits`/`usage` keys and assert
  `canAddResource`/`remaining`/`isAtLimit` behave for `units_of_measure` and
  `unit_types` (at-limit and under-limit).
- `src/features/organizations/__tests__/subscription-gate-copy.test.ts` — assert
  `resolveGateCopy` resolves defaults for the two new resources and still honors
  overrides.

## Out of scope

- Pre-flight gating of `items_per_unit` (per-unit; would require reading per-unit
  item usage from the overview/rollup endpoints). Server 400 in `AddParLineForm`
  and `StockAdjustSheet` handles it.
- Count-submission `/submit/` and location `/duplicate/` flows (not built yet).
- Any `members` invite UI gating (no invite flow gated today).
