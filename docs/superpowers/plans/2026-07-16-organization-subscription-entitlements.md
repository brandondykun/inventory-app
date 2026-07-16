# Organization Subscription / Entitlements Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fetch the active organization's plan/limits/usage on app load and expose an app-wide entitlements layer that screens use to decide whether a resource may be created.

**Architecture:** Standard React Query layering in `src/features/organizations/` — `api.ts` transport → `queries.ts` hook (background fetch gated on `orgId`, does not block splash) → `useEntitlements()` consumer hook that binds the loaded subscription into ready-to-call checks. The can-add formula lives in one pure, unit-tested module (`entitlements.ts`). Existing create mutations invalidate the subscription key so usage never goes stale.

**Tech Stack:** TypeScript, Expo/React Native, TanStack React Query, axios (shared `apiClient`), Jest (`jest-expo`).

## Global Constraints

- All server state goes through React Query; never call `axios` directly in a component/hook — use the shared `apiClient` from `@/api/client`.
- Query keys are structured arrays from the feature's `keys` object; reads and invalidations share them.
- `limits[r] === null` means **unlimited**. Can-add rule: `limits[r] === null || usage[r] < limits[r]`.
- `usage` has **no `subdivisions`** key — entitlement checks operate on `CountedResource` (`locations | items | members`) only.
- Loading default is **permissive**: when the subscription hasn't loaded, checks allow the action (the server enforces the real cap with a 400).
- Commit messages use Conventional Commits type prefixes (`feat`, `fix`, `chore`, `docs`, `refactor`, `test`, …). **No `Co-Authored-By: Claude` trailer.**
- Run tests with `npm test` (`jest`).

---

### Task 1: Subscription types

**Files:**
- Modify: `src/features/organizations/types.ts` (append after the existing `Organization`/`Paginated` types)

**Interfaces:**
- Consumes: nothing.
- Produces: `PlanTier`, `SubscriptionStatus`, `LimitedResource`, `CountedResource`, `PlanSummary`, `Subscription` — imported by Tasks 2, 3, 4, 5.

- [ ] **Step 1: Add the types**

Append to `src/features/organizations/types.ts`:

```ts
/** A subscribed plan's tier. */
export type PlanTier = "free" | "pro" | "enterprise";

/** Subscription billing state. Only active/trialing may grow the org. */
export type SubscriptionStatus =
  | "active"
  | "trialing"
  | "past_due"
  | "canceled";

/** Resources that carry a limit. `subdivisions` is a per-location cap. */
export type LimitedResource = "locations" | "items" | "members" | "subdivisions";

/** Resources with an org-wide usage count (no `subdivisions`). */
export type CountedResource = "locations" | "items" | "members";

/** The subscribed plan's tier + display name. */
export interface PlanSummary {
  tier: PlanTier;
  name: string;
}

/**
 * An organization's plan, effective per-resource limits, and current usage.
 * `limits` already fold in per-org overrides — the source of truth, not a fixed
 * plan→limit table. A limit of `null` means unlimited. `usage` has no
 * `subdivisions` key (it's a per-location cap, not an org-wide count).
 */
export interface Subscription {
  plan: PlanSummary;
  status: SubscriptionStatus;
  limits: Record<LimitedResource, number | null>;
  usage: Record<CountedResource, number>;
}
```

- [ ] **Step 2: Typecheck**

Run: `npx tsc --noEmit`
Expected: PASS (no errors).

- [ ] **Step 3: Commit**

```bash
git add src/features/organizations/types.ts
git commit -m "feat: add Subscription types for org entitlements"
```

---

### Task 2: Entitlements helpers (pure, TDD)

**Files:**
- Create: `src/features/organizations/entitlements.ts`
- Test: `src/features/organizations/__tests__/entitlements.test.ts`

**Interfaces:**
- Consumes: `Subscription`, `CountedResource` from Task 1.
- Produces:
  - `canAddResource(sub: Subscription, r: CountedResource): boolean`
  - `isAtLimit(sub: Subscription, r: CountedResource): boolean`
  - `remaining(sub: Subscription, r: CountedResource): number | null`
  - `subscriptionActive(sub: Subscription): boolean`
  — all consumed by Task 4.

- [ ] **Step 1: Write the failing tests**

Create `src/features/organizations/__tests__/entitlements.test.ts`:

```ts
import {
  canAddResource,
  isAtLimit,
  remaining,
  subscriptionActive,
} from "../entitlements";
import type { Subscription, SubscriptionStatus } from "../types";

function makeSub(overrides: Partial<Subscription> = {}): Subscription {
  return {
    plan: { tier: "free", name: "Free" },
    status: "active",
    limits: { locations: 2, items: 25, members: 3, subdivisions: 5 },
    usage: { locations: 1, items: 1, members: 1 },
    ...overrides,
  };
}

describe("canAddResource / isAtLimit", () => {
  it("allows when usage is under the limit", () => {
    const sub = makeSub({ usage: { locations: 1, items: 1, members: 1 } });
    expect(canAddResource(sub, "items")).toBe(true);
    expect(isAtLimit(sub, "items")).toBe(false);
  });

  it("blocks when usage equals the limit", () => {
    const sub = makeSub({ usage: { locations: 2, items: 25, members: 3 } });
    expect(canAddResource(sub, "locations")).toBe(false);
    expect(isAtLimit(sub, "locations")).toBe(true);
  });

  it("blocks defensively when usage exceeds the limit", () => {
    const sub = makeSub({ usage: { locations: 5, items: 1, members: 1 } });
    expect(canAddResource(sub, "locations")).toBe(false);
  });

  it("allows unlimited (null) limits regardless of usage", () => {
    const sub = makeSub({
      limits: { locations: null, items: null, members: null, subdivisions: null },
      usage: { locations: 999, items: 999, members: 999 },
    });
    expect(canAddResource(sub, "items")).toBe(true);
    expect(isAtLimit(sub, "items")).toBe(false);
  });
});

describe("remaining", () => {
  it("returns units left under the limit", () => {
    const sub = makeSub({ usage: { locations: 1, items: 10, members: 1 } });
    expect(remaining(sub, "items")).toBe(15);
  });

  it("returns null for unlimited limits", () => {
    const sub = makeSub({
      limits: { locations: null, items: 25, members: 3, subdivisions: 5 },
    });
    expect(remaining(sub, "locations")).toBeNull();
  });

  it("clamps to 0 when at or over the limit (never negative)", () => {
    const sub = makeSub({ usage: { locations: 5, items: 25, members: 1 } });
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

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- entitlements`
Expected: FAIL — cannot find module `../entitlements`.

- [ ] **Step 3: Write the minimal implementation**

Create `src/features/organizations/entitlements.ts`:

```ts
import type { CountedResource, Subscription } from "./types";

/**
 * Whether another unit of resource `r` may be added. Mirrors the backend rule:
 * an unlimited (`null`) limit always allows; otherwise usage must be below the
 * cap. The server enforces the real cap with a 400 — this is the UX affordance.
 */
export function canAddResource(sub: Subscription, r: CountedResource): boolean {
  const limit = sub.limits[r];
  return limit === null || sub.usage[r] < limit;
}

/** Inverse of `canAddResource`. */
export function isAtLimit(sub: Subscription, r: CountedResource): boolean {
  return !canAddResource(sub, r);
}

/** Units remaining before the cap; `null` = unlimited. Never negative. */
export function remaining(
  sub: Subscription,
  r: CountedResource,
): number | null {
  const limit = sub.limits[r];
  return limit === null ? null : Math.max(0, limit - sub.usage[r]);
}

/** Whether the subscription is in a state that permits growth. */
export function subscriptionActive(sub: Subscription): boolean {
  return sub.status === "active" || sub.status === "trialing";
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- entitlements`
Expected: PASS (all cases green).

- [ ] **Step 5: Commit**

```bash
git add src/features/organizations/entitlements.ts src/features/organizations/__tests__/entitlements.test.ts
git commit -m "feat: add pure entitlements helpers for plan limits"
```

---

### Task 3: Transport + query hook

**Files:**
- Modify: `src/features/organizations/api.ts` (add `fetchSubscription`; extend the `import type` block at lines 3-7 to include `Subscription`)
- Modify: `src/features/organizations/queries.ts` (add `subscription` key at lines 6-9; add `useSubscriptionQuery`; import `fetchSubscription`)

**Interfaces:**
- Consumes: `Subscription` from Task 1.
- Produces:
  - `fetchSubscription(orgId: string): Promise<Subscription>`
  - `organizationKeys.subscription(orgId: string)` → `readonly ["organizations", "subscription", string]`
  - `useSubscriptionQuery(orgId: string | undefined)` → React Query result of `Subscription` — consumed by Tasks 4 and 5.

- [ ] **Step 1: Add the transport function**

In `src/features/organizations/api.ts`, add `Subscription` to the existing type import (lines 3-7) so it reads:

```ts
import type {
  CreateOrganizationRequest,
  Organization,
  Paginated,
  Subscription,
} from "./types";
```

Then append the function:

```ts
/** Fetch an organization's plan, effective limits, and current usage. */
export async function fetchSubscription(
  orgId: string,
): Promise<Subscription> {
  const { data } = await apiClient.get<Subscription>(
    `/api/organizations/${orgId}/subscription/`,
  );
  return data;
}
```

- [ ] **Step 2: Add the query key and hook**

In `src/features/organizations/queries.ts`, update the import at line 3 and the `organizationKeys` object (lines 6-9), then add the hook:

```ts
import { fetchOrganizations, fetchSubscription } from "./api";
```

```ts
export const organizationKeys = {
  all: ["organizations"] as const,
  list: () => [...organizationKeys.all, "list"] as const,
  // Members/invites: when a frontend invites feature lands, its create
  // mutation must invalidate this key so member usage stays fresh.
  subscription: (orgId: string) =>
    [...organizationKeys.all, "subscription", orgId] as const,
};
```

```ts
/**
 * The active org's plan/limits/usage. Fires in the background once `orgId` is
 * known (does not block the splash); idle until then. Freshness after a create
 * is handled by explicit invalidation in the create mutations.
 */
export function useSubscriptionQuery(orgId: string | undefined) {
  return useQuery({
    queryKey: organizationKeys.subscription(orgId ?? ""),
    queryFn: () => fetchSubscription(orgId as string),
    enabled: !!orgId,
  });
}
```

- [ ] **Step 3: Typecheck**

Run: `npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add src/features/organizations/api.ts src/features/organizations/queries.ts
git commit -m "feat: add subscription fetch + query hook"
```

---

### Task 4: `useEntitlements` consumer hook

**Files:**
- Modify: `src/features/organizations/hooks.ts` (add `useEntitlements` below the existing `useActiveOrganization`; add imports)

**Interfaces:**
- Consumes: `useActiveOrganization` (existing, same file), `useSubscriptionQuery` (Task 3), the four helpers (Task 2), `CountedResource` + `Subscription` (Task 1).
- Produces: `useEntitlements()` returning `{ subscription, isPending, isError, canAddResource, isAtLimit, remaining, subscriptionActive }` where the four checks are bound closures taking only the resource (checks) / no args (`subscriptionActive`).

- [ ] **Step 1: Add imports**

At the top of `src/features/organizations/hooks.ts`, add:

```ts
import {
  canAddResource as canAdd,
  isAtLimit as atLimit,
  remaining as remainingFor,
  subscriptionActive as isActive,
} from "./entitlements";
import { useOrganizationsQuery, useSubscriptionQuery } from "./queries";
import type { CountedResource, Organization } from "./types";
```

(Replace the existing `useOrganizationsQuery` and `Organization` imports with these combined lines — do not duplicate them.)

- [ ] **Step 2: Add the hook**

Append to `src/features/organizations/hooks.ts`:

```ts
/**
 * App-wide entitlement checks for the active org. Binds the loaded subscription
 * into ready-to-call helpers so screens never re-implement the limit formula or
 * thread the subscription object around: `canAddResource("items")`.
 *
 * Permissive while loading: when the subscription hasn't resolved, checks allow
 * the action. Usage can be seconds-stale and the network slow; the API enforces
 * the real cap with a 400, so a permissive default avoids a false upgrade prompt
 * on a not-yet-loaded fetch. Callers wanting a stricter UX can read `isPending`.
 */
export function useEntitlements() {
  const { orgId } = useActiveOrganization();
  const query = useSubscriptionQuery(orgId);
  const sub = query.data;
  return {
    subscription: sub,
    isPending: query.isPending,
    isError: query.isError,
    canAddResource: (r: CountedResource) => (sub ? canAdd(sub, r) : true),
    isAtLimit: (r: CountedResource) => (sub ? atLimit(sub, r) : false),
    remaining: (r: CountedResource) => (sub ? remainingFor(sub, r) : null),
    subscriptionActive: () => (sub ? isActive(sub) : true),
  };
}
```

- [ ] **Step 3: Typecheck**

Run: `npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add src/features/organizations/hooks.ts
git commit -m "feat: add useEntitlements hook for plan gating"
```

---

### Task 5: Keep usage fresh — invalidate on create

**Files:**
- Modify: `src/features/inventory/mutations.ts` — import `organizationKeys`; add subscription invalidation in `useCreateInventoryUnitMutation.onSuccess` (around lines 41-51) and `useCreateItemMutation.onSuccess` (around lines 99-103)

**Interfaces:**
- Consumes: `organizationKeys.subscription` (Task 3).
- Produces: nothing new — behavioral change only (usage refetches after a counted-resource create).

- [ ] **Step 1: Import the org keys**

In `src/features/inventory/mutations.ts`, add below the existing `@/features/organizations/types` import (line 3):

```ts
import { organizationKeys } from "@/features/organizations/queries";
```

- [ ] **Step 2: Invalidate on location create**

In `useCreateInventoryUnitMutation`, the `onSuccess` currently invalidates the units list and (when `created.parent`) the parent overview. Add a subscription invalidation gated on **top-level only** — a subdivision does not move any org-wide usage count. The block becomes:

```ts
    onSuccess: (created) => {
      queryClient.invalidateQueries({
        queryKey: inventoryKeys.units(orgId ?? ""),
      });
      // A subdivision changes its parent's detail (new card + counts).
      if (created.parent) {
        queryClient.invalidateQueries({
          queryKey: inventoryKeys.overview(orgId ?? "", created.parent),
        });
      } else {
        // A top-level unit is a "location" — it moves org-wide usage, so the
        // entitlements gate must refetch. Subdivisions have no org-wide count.
        queryClient.invalidateQueries({
          queryKey: organizationKeys.subscription(orgId ?? ""),
        });
      }
    },
```

- [ ] **Step 3: Invalidate on item create**

In `useCreateItemMutation`, the `onSuccess` currently invalidates every item-search query by prefix. Add the subscription invalidation so item usage refetches:

```ts
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [...inventoryKeys.all, "items", orgId ?? ""],
      });
      // A new item moves org-wide usage — refetch the entitlements gate.
      queryClient.invalidateQueries({
        queryKey: organizationKeys.subscription(orgId ?? ""),
      });
    },
```

- [ ] **Step 4: Typecheck and run the full test suite**

Run: `npx tsc --noEmit && npm test`
Expected: PASS — typecheck clean, all existing tests plus the entitlements tests green.

- [ ] **Step 5: Commit**

```bash
git add src/features/inventory/mutations.ts
git commit -m "feat: refetch subscription usage after creating a location or item"
```

---

## Self-Review

**Spec coverage:**
- Types (§Components.1) → Task 1. ✓
- Transport `fetchSubscription` (§Components.2) → Task 3. ✓
- Query hook + `subscription` key, `enabled: !!orgId`, no splash block (§Components.3) → Task 3. ✓
- Entitlements pure helpers (§Components.4) → Task 2 (TDD). ✓
- `useEntitlements` consumer hook + permissive-loading default (§Components.5) → Task 4. ✓
- Freshness: item always, location only when top-level, members note (§Components.6) → Task 5 + key comment in Task 3. ✓
- Errors: no new handling, `isError` exposed (§Components.7) → Task 4 returns `isError`. ✓
- Tests: `entitlements.test.ts` covering the four helpers across null/under/at/over + all statuses (§Testing) → Task 2. ✓

**Placeholder scan:** No TBD/TODO; every code step shows complete code; commands have expected output.

**Type consistency:** `Subscription`, `CountedResource`, `LimitedResource`, `PlanSummary`, `PlanTier`, `SubscriptionStatus` defined in Task 1 and used verbatim in Tasks 2-5. `fetchSubscription`, `useSubscriptionQuery`, and `organizationKeys.subscription` names match across Tasks 3-5. `useEntitlements` return shape matches the spec.
