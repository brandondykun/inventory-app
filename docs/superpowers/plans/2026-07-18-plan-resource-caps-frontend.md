# Plan Resource Caps Frontend Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Align the frontend `Subscription` model with the backend's expanded plan caps and bring the two new org-wide caps (units of measure, unit types) to full parity with the existing add-location / add-item pre-flight upgrade gate.

**Architecture:** The existing entitlements stack (`entitlements.ts` helpers → `useEntitlements` → `useSubscriptionGate().guard` → full-screen `/subscription-gate` route) is generic over a `CountedResource` union. Widening that union plus the gate-copy table and the gate screen's accept-list automatically threads the two new resources through every helper. Two picker call sites gain a `guard(...)` wrapper, and the two create mutations gain a subscription-query invalidation so the gate's usage counts stay fresh. The per-unit `items_per_unit` cap and the not-yet-built submit/duplicate flows are left to the server's 400, which every create flow already renders via `getErrorMessage`.

**Tech Stack:** TypeScript, React Native / Expo Router, TanStack React Query, Jest (`jest-expo` preset, babel transform — no typecheck in tests).

## Global Constraints

- Commit messages use Conventional Commits type prefixes (`feat`, `fix`, `docs`, `test`, `refactor`, …) and **must not** include a `Co-Authored-By: Claude` trailer.
- `jest-expo` strips types without typechecking and `testMatch` is `**/__tests__/**/*.test.ts` (only `.ts`, not `.tsx`). Behavioral coverage lives in `.test.ts` files; type correctness is verified separately with `npx tsc --noEmit`.
- New counted resources (has a `usage` entry): `units_of_measure`, `unit_types`. New limit-only resource (no `usage` entry): `items_per_unit`. Existing limit-only resource: `subdivisions`.
- `limits` has 7 keys; `usage` has 5 keys. A limit value of `null` means unlimited.
- Follow the established `ItemPicker.openCreate` → `guard("items", cb)` pattern exactly for the new guards.

---

### Task 1: Widen the Subscription model + gate copy

**Files:**
- Modify: `src/features/organizations/types.ts` (the `CountedResource` / `LimitedResource` unions and the `Subscription` doc-comment)
- Modify: `src/features/organizations/subscription-gate-copy.ts` (`DEFAULTS` table)
- Test: `src/features/organizations/__tests__/entitlements.test.ts` (rewrite fixture + add cases)
- Test: `src/features/organizations/__tests__/subscription-gate-copy.test.ts` (add cases)

**Interfaces:**
- Consumes: nothing new.
- Produces:
  - `type CountedResource = "locations" | "items" | "members" | "units_of_measure" | "unit_types"`
  - `type LimitedResource = CountedResource | "subdivisions" | "items_per_unit"`
  - `Subscription.limits: Record<LimitedResource, number | null>` (7 keys), `Subscription.usage: Record<CountedResource, number>` (5 keys)
  - `resolveGateCopy("units_of_measure" | "unit_types")` returns non-empty default title/body.

Widening `CountedResource` forces `DEFAULTS` (typed `Record<CountedResource, …>`) to add the two entries and forces every full `limits`/`usage` object literal in the tests to carry the new keys — so all four files change together to keep `tsc` green.

- [ ] **Step 1: Rewrite the entitlements test with a merge-based fixture and new cases**

Replace the whole contents of `src/features/organizations/__tests__/entitlements.test.ts` with:

```ts
import {
  canAddResource,
  isAtLimit,
  remaining,
  subscriptionActive,
} from "../entitlements";
import type {
  CountedResource,
  LimitedResource,
  Subscription,
  SubscriptionStatus,
} from "../types";

const DEFAULT_LIMITS: Record<LimitedResource, number | null> = {
  locations: 2,
  items: 25,
  members: 3,
  subdivisions: 5,
  items_per_unit: 15,
  units_of_measure: 10,
  unit_types: 15,
};

const DEFAULT_USAGE: Record<CountedResource, number> = {
  locations: 1,
  items: 1,
  members: 1,
  units_of_measure: 1,
  unit_types: 1,
};

/** Build a Subscription, shallow-merging only the limit/usage keys a test cares about. */
function makeSub(overrides: {
  status?: SubscriptionStatus;
  limits?: Partial<Record<LimitedResource, number | null>>;
  usage?: Partial<Record<CountedResource, number>>;
} = {}): Subscription {
  return {
    plan: { tier: "free", name: "Free" },
    status: overrides.status ?? "active",
    limits: { ...DEFAULT_LIMITS, ...overrides.limits },
    usage: { ...DEFAULT_USAGE, ...overrides.usage },
  };
}

describe("canAddResource / isAtLimit", () => {
  it("allows when usage is under the limit", () => {
    const sub = makeSub({ usage: { items: 1 } });
    expect(canAddResource(sub, "items")).toBe(true);
    expect(isAtLimit(sub, "items")).toBe(false);
  });

  it("blocks when usage equals the limit", () => {
    const sub = makeSub({ usage: { locations: 2 } });
    expect(canAddResource(sub, "locations")).toBe(false);
    expect(isAtLimit(sub, "locations")).toBe(true);
  });

  it("blocks defensively when usage exceeds the limit", () => {
    const sub = makeSub({ usage: { locations: 5 } });
    expect(canAddResource(sub, "locations")).toBe(false);
  });

  it("allows unlimited (null) limits regardless of usage", () => {
    const sub = makeSub({
      limits: { items: null },
      usage: { items: 999 },
    });
    expect(canAddResource(sub, "items")).toBe(true);
    expect(isAtLimit(sub, "items")).toBe(false);
  });

  it("gates the new org-wide counted resources", () => {
    const sub = makeSub({
      limits: { units_of_measure: 10, unit_types: 15 },
      usage: { units_of_measure: 10, unit_types: 4 },
    });
    expect(canAddResource(sub, "units_of_measure")).toBe(false);
    expect(isAtLimit(sub, "units_of_measure")).toBe(true);
    expect(canAddResource(sub, "unit_types")).toBe(true);
  });
});

describe("remaining", () => {
  it("returns units left under the limit", () => {
    const sub = makeSub({ usage: { items: 10 } });
    expect(remaining(sub, "items")).toBe(15);
  });

  it("computes remaining for the new counted resources", () => {
    const sub = makeSub({
      limits: { unit_types: 15 },
      usage: { unit_types: 6 },
    });
    expect(remaining(sub, "unit_types")).toBe(9);
  });

  it("returns null for unlimited limits", () => {
    const sub = makeSub({ limits: { locations: null } });
    expect(remaining(sub, "locations")).toBeNull();
  });

  it("clamps to 0 when at or over the limit (never negative)", () => {
    const sub = makeSub({ usage: { locations: 5, items: 25 } });
    expect(remaining(sub, "locations")).toBe(0);
    expect(remaining(sub, "items")).toBe(0);
  });
});

describe("subscriptionActive", () => {
  const cases: Array<[SubscriptionStatus, boolean]> = [
    ["active", true],
    ["trialing", true],
    ["past_due", false],
    ["canceled", false],
  ];
  it.each(cases)("status %s -> %s", (status, expected) => {
    expect(subscriptionActive(makeSub({ status }))).toBe(expected);
  });
});
```

- [ ] **Step 2: Add gate-copy cases for the two new resources**

Append these two tests inside the `describe("resolveGateCopy", …)` block in `src/features/organizations/__tests__/subscription-gate-copy.test.ts` (before its closing `});`):

```ts
  it("returns default copy for the new org-wide resources", () => {
    const uom = resolveGateCopy("units_of_measure");
    expect(uom.title).toBe("Unit-of-measure limit reached");
    expect(uom.body).toContain("units of measure");
    expect(uom.upgradeLabel).toBe("Upgrade plan");

    const types = resolveGateCopy("unit_types");
    expect(types.title).toBe("Unit-type limit reached");
    expect(types.body).toContain("unit types");
  });
```

- [ ] **Step 3: Run the tests to verify they fail**

Run: `npm test -- src/features/organizations/__tests__/entitlements.test.ts src/features/organizations/__tests__/subscription-gate-copy.test.ts`
Expected: FAIL — the gate-copy suite fails because `resolveGateCopy("units_of_measure"/"unit_types")` returns `undefined` title/body (no `DEFAULTS` entry yet). The rewritten entitlements cases may already pass at runtime (babel strips types, and the helpers are generic), so the red driving this change comes from the gate-copy file; the missing type members are enforced by `tsc` in Step 7.

- [ ] **Step 4: Widen the resource unions in `types.ts`**

In `src/features/organizations/types.ts`, replace the two type aliases (currently lines ~36-40):

```ts
/** Resources that carry a limit. `subdivisions` is a per-location cap. */
export type LimitedResource = "locations" | "items" | "members" | "subdivisions";

/** Resources with an org-wide usage count (no `subdivisions`). */
export type CountedResource = "locations" | "items" | "members";
```

with:

```ts
/** Resources with an org-wide usage count. Each has a `usage` entry. */
export type CountedResource =
  | "locations"
  | "items"
  | "members"
  | "units_of_measure"
  | "unit_types";

/**
 * Resources that carry a limit. Adds the two limit-only caps that have no
 * org-wide usage entry: `subdivisions` (per-location) and `items_per_unit`
 * (per-unit).
 */
export type LimitedResource = CountedResource | "subdivisions" | "items_per_unit";
```

Then update the `Subscription` interface doc-comment (currently lines ~48-53) to read:

```ts
/**
 * An organization's plan, effective per-resource limits, and current usage.
 * `limits` already fold in per-org overrides — the source of truth, not a fixed
 * plan→limit table. A limit of `null` means unlimited. `usage` omits the
 * limit-only caps (`subdivisions`, `items_per_unit`) — they're per-location /
 * per-unit caps, not org-wide counts.
 */
```

Leave the interface body (`limits: Record<LimitedResource, number | null>`, `usage: Record<CountedResource, number>`) unchanged — the widened unions flow through it.

- [ ] **Step 5: Add the two gate-copy defaults**

In `src/features/organizations/subscription-gate-copy.ts`, add these two entries to the `DEFAULTS` object (after the `members` entry, before the closing `};`):

```ts
  units_of_measure: {
    title: "Unit-of-measure limit reached",
    body: "You've reached the number of units of measure your plan allows. Upgrade to add more.",
  },
  unit_types: {
    title: "Unit-type limit reached",
    body: "You've reached the number of unit types your plan allows. Upgrade to add more.",
  },
```

- [ ] **Step 6: Run the tests to verify they pass**

Run: `npm test -- src/features/organizations/__tests__/entitlements.test.ts src/features/organizations/__tests__/subscription-gate-copy.test.ts`
Expected: PASS (all cases green).

- [ ] **Step 7: Typecheck the widened model**

Run: `npx tsc --noEmit`
Expected: no errors. (If `DEFAULTS` or a test fixture is missing a key, tsc reports the exact missing property — add it.)

- [ ] **Step 8: Commit**

```bash
git add src/features/organizations/types.ts src/features/organizations/subscription-gate-copy.ts src/features/organizations/__tests__/entitlements.test.ts src/features/organizations/__tests__/subscription-gate-copy.test.ts
git commit -m "feat: model new plan caps and add gate copy for units of measure and unit types"
```

---

### Task 2: Refetch subscription usage after creating a UoM / unit type

**Files:**
- Modify: `src/features/inventory/mutations.ts` (`useCreateUnitTypeMutation` ~lines 68-93, `useCreateUnitOfMeasureMutation` ~lines 119-138)

**Interfaces:**
- Consumes: `organizationKeys.subscription(orgId)` — already imported and used in this file by `useCreateItemMutation` / `useCreateInventoryUnitMutation`.
- Produces: no signature change; both mutations now invalidate the org's subscription query on success.

Without this, creating a UoM or unit type moves org-wide usage but the cached subscription stays stale, so the new pre-flight gate would misfire (allow past the cap, or block one early). No `.test.ts` covers mutations; verification is `tsc` + the manual check below.

- [ ] **Step 1: Invalidate the subscription query in `useCreateUnitTypeMutation`**

In `src/features/inventory/mutations.ts`, at the end of `useCreateUnitTypeMutation`'s `onSuccess` (immediately after the existing `invalidateQueries({ queryKey: [...inventoryKeys.all, "unit-types", orgId ?? ""] })` call, before the closing `}` of `onSuccess`), add:

```ts
      // A new unit type moves org-wide usage — refetch the entitlements gate.
      queryClient.invalidateQueries({
        queryKey: organizationKeys.subscription(orgId ?? ""),
      });
```

- [ ] **Step 2: Invalidate the subscription query in `useCreateUnitOfMeasureMutation`**

In the same file, at the end of `useCreateUnitOfMeasureMutation`'s `onSuccess` (immediately after the existing `invalidateQueries({ queryKey: key })` call), add:

```ts
      // A new unit of measure moves org-wide usage — refetch the entitlements gate.
      queryClient.invalidateQueries({
        queryKey: organizationKeys.subscription(orgId ?? ""),
      });
```

- [ ] **Step 3: Typecheck**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add src/features/inventory/mutations.ts
git commit -m "feat: refetch subscription usage after creating a unit of measure or unit type"
```

---

### Task 3: Pre-flight gate the UoM and unit-type create flows

**Files:**
- Modify: `src/app/subscription-gate.tsx` (`COUNTED_RESOURCES` array, ~line 18)
- Modify: `src/features/inventory/components/UomPicker.tsx` (imports + `openCreate`, ~lines 1-60)
- Modify: `src/features/inventory/components/UnitForm.tsx` (imports + create-type trigger, ~lines 1-20, 59, 107, 114)

**Interfaces:**
- Consumes: `useSubscriptionGate()` → `guard(resource, onAllowed)` from `@/features/organizations/use-subscription-gate`; the widened `CountedResource` from Task 1.
- Produces: no exported signature changes; blocked users are routed to `/subscription-gate` instead of opening the create sheet.

The gate screen must accept the new `resource` params or it dismisses immediately (its `isCountedResource` guard). No `.test.ts` covers these `.tsx` files; verification is `tsc` + `expo lint` + the manual browser check.

- [ ] **Step 1: Let the gate screen accept the new resources**

In `src/app/subscription-gate.tsx`, replace the `COUNTED_RESOURCES` constant (line ~18):

```ts
const COUNTED_RESOURCES: CountedResource[] = ["locations", "items", "members"];
```

with:

```ts
const COUNTED_RESOURCES: CountedResource[] = [
  "locations",
  "items",
  "members",
  "units_of_measure",
  "unit_types",
];
```

- [ ] **Step 2: Guard the UoM create flow**

In `src/features/inventory/components/UomPicker.tsx`, add the import (with the other `@/` imports, after the `useThemeColors` import on line 7):

```ts
import { useSubscriptionGate } from "@/features/organizations/use-subscription-gate";
```

Inside the `UomPicker` component body, next to the other hooks (after `const colors = useThemeColors();`, line ~33), add:

```ts
  const { guard } = useSubscriptionGate();
```

Then replace the existing `openCreate` (lines ~57-60):

```ts
  const openCreate = () => {
    createSheetRef.current?.present();
    sheetRef.current?.dismiss();
  };
```

with the guarded version (mirrors `ItemPicker.openCreate`):

```ts
  const openCreate = () =>
    guard("units_of_measure", () => {
      createSheetRef.current?.present();
      sheetRef.current?.dismiss();
    });
```

- [ ] **Step 3: Guard the unit-type create flow**

In `src/features/inventory/components/UnitForm.tsx`, add the import (after the `useThemeColors` import on line 11):

```ts
import { useSubscriptionGate } from "@/features/organizations/use-subscription-gate";
```

Inside the component body, next to the existing `const unitTypeSheetRef = useRef<CreateUnitTypeSheetRef>(null);` (line ~59), add the hook and a single shared handler so both trigger points are gated identically:

```ts
  const { guard } = useSubscriptionGate();
  const openCreateType = () =>
    guard("unit_types", () => unitTypeSheetRef.current?.present());
```

Then replace both inline triggers with `openCreateType`:
- Line ~107: `onCreateType={() => unitTypeSheetRef.current?.present()}` → `onCreateType={openCreateType}`
- Line ~114: `onPress={() => unitTypeSheetRef.current?.present()}` → `onPress={openCreateType}`

- [ ] **Step 4: Typecheck and lint**

Run: `npx tsc --noEmit`
Expected: no errors.

Run: `npm run lint`
Expected: no new errors in the three modified files.

- [ ] **Step 5: Manual verification (web)**

Follow the `web-styling` skill's browser-verify flow. With an org already at (or forced to) its `units_of_measure` limit:
1. Open the add-par-line form → UoM picker → "Create new unit". Confirm the full-screen `/subscription-gate` appears titled "Unit-of-measure limit reached" showing "N of N used", instead of the create sheet.
2. Repeat for a unit type at its `unit_types` limit via UnitForm's "Create a new type" link.
3. With usage under the limit, confirm both create sheets still open normally, and that after creating one the gate reflects the new usage (Task 2).

- [ ] **Step 6: Commit**

```bash
git add src/app/subscription-gate.tsx src/features/inventory/components/UomPicker.tsx src/features/inventory/components/UnitForm.tsx
git commit -m "feat: gate unit-of-measure and unit-type creation behind the plan limit"
```

---

## Notes / Out of Scope

- `items_per_unit` per-unit cap: not pre-flight gated (no org-wide usage). The server 400 already renders in `AddParLineForm` and `StockAdjustSheet` via `getErrorMessage`.
- Count-submission `/submit/` and location `/duplicate/` flows: not built in the frontend yet; no work now.
- Catalog-item cap value change (25→100 / 1000→1300) and Pro subdivisions tightening: server-side value changes only, unchanged endpoints/messages.
