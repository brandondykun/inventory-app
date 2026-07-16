# Organization subscription / entitlements — design

**Date:** 2026-07-16
**Status:** Approved, ready for implementation plan

## Goal

Fetch the active organization's plan, limits, and usage on app load (as soon as
`orgId` is known) and expose it app-wide as an **entitlements** layer that any
screen can query to decide whether a resource may be created. This spec covers
only the fetch + entitlements API. The plan-upgrade modal is out of scope and
built later; this feature gives it the data and checks it will consume.

## Backend contract

`GET /api/organizations/{org_id}/subscription/` — read-only, any org member.
JWT auth (handled by the shared axios client). Returns 200:

```json
{
  "plan":   { "tier": "free", "name": "Free" },
  "status": "active",
  "limits": { "locations": 2, "items": 25, "members": 3, "subdivisions": 5 },
  "usage":  { "locations": 1, "items": 1, "members": 1 }
}
```

- `limits[r] === null` means **unlimited**. Limits already fold in per-org
  overrides — they are the source of truth, not a fixed plan→limit table.
- `usage` has **no `subdivisions`** key — subdivisions is a per-location cap, not
  an org-wide count. Its limit is returned; there is no usage number for it.
- `status`: `active | trialing | past_due | canceled`. Anything other than
  active/trialing means the org can't grow until billing is resolved.
- Can-add rule (per counted resource `r`): `limits[r] === null || usage[r] < limits[r]`.
- Errors: 403 if caller isn't a member; 404 if the org doesn't exist. Wrapped in
  the standard envelope `{ "error": { "status_code", "detail" } }`, already
  understood by `getErrorMessage` (`src/lib/api-error.ts`).

Server-side, the create endpoints for locations, items, and invites reject
over-limit requests with HTTP 400 `{ "non_field_errors": ["…"] }`. That is the
real backstop — the frontend gate is a UX affordance, not the enforcement.

## Feature home & layering

Lives in `src/features/organizations/` (subscription is an org concept), using
the repo's standard React Query layering: `api.ts` (transport) → `queries.ts`
(hook) → consumer hook in `hooks.ts`, with pure logic in `entitlements.ts`.

## Components

### 1. Types — `organizations/types.ts` (additions)

```ts
export type PlanTier = "free" | "pro" | "enterprise";
export type SubscriptionStatus = "active" | "trialing" | "past_due" | "canceled";

/** Resources that carry a limit. `subdivisions` is a per-location cap. */
export type LimitedResource = "locations" | "items" | "members" | "subdivisions";
/** Resources with an org-wide usage count (no `subdivisions`). */
export type CountedResource = "locations" | "items" | "members";

export interface PlanSummary {
  tier: PlanTier;
  name: string;
}

export interface Subscription {
  plan: PlanSummary;
  status: SubscriptionStatus;
  limits: Record<LimitedResource, number | null>; // null = unlimited
  usage: Record<CountedResource, number>;
}
```

### 2. Transport — `organizations/api.ts` (addition)

```ts
export async function fetchSubscription(orgId: string): Promise<Subscription> {
  const { data } = await apiClient.get<Subscription>(
    `/api/organizations/${orgId}/subscription/`,
  );
  return data;
}
```

### 3. Query — `organizations/queries.ts` (additions)

Add to the existing `organizationKeys` object:

```ts
subscription: (orgId: string) =>
  [...organizationKeys.all, "subscription", orgId] as const,
```

```ts
export function useSubscriptionQuery(orgId: string | undefined) {
  return useQuery({
    queryKey: organizationKeys.subscription(orgId ?? ""),
    queryFn: () => fetchSubscription(orgId as string),
    enabled: !!orgId,
  });
}
```

Uses the global query-client defaults (`staleTime: 30s`, `retry: 1`). Fires in
the background the moment `orgId` resolves; it does **not** gate the splash — app
entry stays fast. Freshness after a create is handled by explicit invalidation
(below), so no special `staleTime` override is needed.

### 4. Entitlements helpers — `organizations/entitlements.ts` (new, pure)

Pure functions over a `Subscription`, unit-tested. These encode the backend rule
in exactly one place:

```ts
export function canAddResource(sub: Subscription, r: CountedResource): boolean {
  const limit = sub.limits[r];
  return limit === null || sub.usage[r] < limit;
}
export function isAtLimit(sub: Subscription, r: CountedResource): boolean {
  return !canAddResource(sub, r);
}
/** Units remaining before the cap; null = unlimited. Never negative. */
export function remaining(sub: Subscription, r: CountedResource): number | null {
  const limit = sub.limits[r];
  return limit === null ? null : Math.max(0, limit - sub.usage[r]);
}
export function subscriptionActive(sub: Subscription): boolean {
  return sub.status === "active" || sub.status === "trialing";
}
```

Helpers operate on `CountedResource` (has a usage number). `subdivisions` is
excluded because it has no org-wide usage to compare against; its per-location
enforcement is a separate concern, not part of this app-wide gate.

### 5. Consumer hook — `organizations/hooks.ts` (addition)

`useEntitlements()` binds the active org's subscription into ready-to-call
checks so screens never re-implement the formula or thread the subscription
object around:

```ts
export function useEntitlements() {
  const { orgId } = useActiveOrganization();
  const query = useSubscriptionQuery(orgId);
  const sub = query.data;
  return {
    subscription: sub,
    isPending: query.isPending,
    isError: query.isError,
    // Permissive while loading (sub === undefined): allow, since the server
    // enforces caps with a 400 and stale/absent usage must not false-block.
    canAddResource: (r: CountedResource) => (sub ? canAddResource(sub, r) : true),
    isAtLimit: (r: CountedResource) => (sub ? isAtLimit(sub, r) : false),
    remaining: (r: CountedResource) => (sub ? remaining(sub, r) : null),
    subscriptionActive: () => (sub ? subscriptionActive(sub) : true),
  };
}
```

**Loading default = permissive.** If the subscription hasn't loaded, checks
allow the action. Rationale: usage can be seconds-stale, the network can be slow,
and the API enforces the real cap server-side with a clean 400 — a permissive
default avoids a false "upgrade" prompt on a not-yet-loaded fetch. The later
modal work owns the exact loading UX and can inspect `isPending`/`isError`.

### 6. Freshness — invalidate on create

Usage counts move whenever a counted resource is created, so the create
mutations must invalidate the subscription key in `onSuccess`:

- `useCreateItemMutation` (`inventory/mutations.ts`) — invalidate
  `organizationKeys.subscription(orgId)` (items usage changed).
- `useCreateInventoryUnitMutation` (`inventory/mutations.ts`) — invalidate the
  subscription key **only when `!created.parent`** (a top-level location moves
  `usage.locations`; a subdivision does not move any org-wide usage count).
- **Members/invites:** no frontend invites feature exists yet. When it lands, its
  create mutation must invalidate the subscription key too. Leave a short code
  comment at the subscription key definition noting this so it isn't missed.

Importing `organizationKeys` into `inventory/mutations.ts` is a normal
cross-feature key reference (mirrors how inventory already imports
`Paginated` from `organizations/types`).

### 7. Errors

No new error handling. Consumers that render an error state use
`getErrorMessage(query.error)`. The 401 refresh path is the axios interceptor's
job. `useEntitlements` exposes `isError` for callers that want to react.

## Data flow

```
app load → org list resolves (root gate) → orgId known
        → useSubscriptionQuery(orgId) fires in background (does not block splash)
        → subscription cached under ["organizations","subscription",orgId]
screen   → useEntitlements() → canAddResource("items") → gate UI
create   → mutation onSuccess invalidates subscription key → usage refetches
```

## Testing

TDD. `organizations/__tests__/entitlements.test.ts` (pure, no network), covering:

- `canAddResource` / `isAtLimit`: unlimited (`null`), under limit, exactly at
  limit, and (defensively) over limit.
- `remaining`: unlimited → `null`; under limit → positive; at/over limit → `0`
  (never negative).
- `subscriptionActive`: `true` for `active` and `trialing`; `false` for
  `past_due` and `canceled`.

The query hook, api function, and mutation wiring are thin and covered by the
existing manual/integration flow; the pure entitlements logic is where the tests
earn their keep.

## Out of scope

- The plan-upgrade modal and any gating UI copy.
- Per-location subdivision-cap enforcement UX.
- Multi-org switching (still first-org via `useActiveOrganization`).
- Members/invites invalidation wiring (no frontend feature yet — noted for when
  it lands).
