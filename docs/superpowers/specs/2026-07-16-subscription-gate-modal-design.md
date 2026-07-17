# Subscription gate modal — design

**Date:** 2026-07-16
**Status:** Approved, ready for implementation plan

## Goal

A single reusable "upgrade" gate that intercepts a resource-create action when the
org is at its plan limit. Pressing an add button (add location, add item, …)
checks entitlements first: under the limit, the create action runs as normal; at
the limit, a modal appears explaining the limit and offering an upgrade — and the
create action never runs, so the user is never dropped onto a form they can't
submit. The modal is reused across call sites with per-action copy.

Builds on the existing entitlements layer: `useEntitlements()`
(`src/features/organizations/hooks.ts`) and the cached subscription query
(populated on app load in `src/app/_layout.tsx`).

## Key behaviour — the guard runs the action only when allowed

```ts
const { guard } = useSubscriptionGate();
onPress={() => guard("locations", () => router.push("/locations/create"))}
```

`guard(resource, onAllowed, overrides?)`:
- Reads `canAddResource(resource)` from the cached entitlements.
- **Allowed** (under limit, or subscription not yet loaded → permissive) → calls
  `onAllowed()`. This is where navigation / sheet-present lives.
- **Blocked** (at limit) → opens the shared modal with resolved copy + the
  resource's usage/limit numbers, and does **not** call `onAllowed()`.

Because the create action is *inside* `onAllowed`, a blocked user never navigates.
Dismissing the modal leaves them exactly where they pressed the button — no
navigation ever fired.

## Architecture

One modal instance mounted app-wide by a provider; call sites reach it through a
hook. The modal is purely presentational so the always-mounted provider never
calls `useEntitlements` (which would trigger the org query while signed out) — the
hook, used only inside protected screens, computes everything and hands the modal
plain data.

### 1. `organizations/subscription-gate-copy.ts` (new, pure)

The per-resource default copy + a resolver merged with call-site overrides.

```ts
import type { CountedResource } from "./types";

export interface GateCopy {
  title: string;
  body: string;
  upgradeLabel: string;
  dismissLabel: string;
}

const DEFAULTS: Record<CountedResource, Pick<GateCopy, "title" | "body">> = {
  locations: {
    title: "Location limit reached",
    body: "You've reached the number of locations your plan allows. Upgrade to add more.",
  },
  items: {
    title: "Item limit reached",
    body: "You've reached the number of items your plan allows. Upgrade to add more.",
  },
  members: {
    title: "Member limit reached",
    body: "You've reached the number of members your plan allows. Upgrade to invite more.",
  },
};

const BUTTON_DEFAULTS = {
  upgradeLabel: "Upgrade plan",
  dismissLabel: "Not now",
} as const;

/** Resolve the copy for a resource, letting a call site override any field. */
export function resolveGateCopy(
  resource: CountedResource,
  overrides?: Partial<GateCopy>,
): GateCopy {
  return { ...DEFAULTS[resource], ...BUTTON_DEFAULTS, ...overrides };
}
```

Terminology follows the nomenclature skill: "location", "item", "member".

### 2. `organizations/components/SubscriptionGateModal.tsx` (new, presentational)

A themed `BottomSheet` (reusing `@/components/ui/BottomSheet`, matching the
`CreateItemSheet` / `StockAdjustSheet` convention — the app already ships these
sheets on web + mobile, so it's cross-platform-safe). Fully controlled by props;
no data hooks inside.

Props:
```ts
interface SubscriptionGateModalProps {
  ref?: Ref<BottomSheetRef>;
  copy: GateCopy | null;          // current copy; null before first open
  usage?: number;                 // for the "X of Y used" line
  limit?: number | null;
  onUpgrade: () => void;
  onDismiss: () => void;
}
```

Content: an upgrade icon (lucide `Sparkles` — a plan/upgrade affordance, not a
domain noun, so outside the nomenclature icon set; easily swapped), the `title`,
the `body`, an optional usage line (`{usage} of {limit} used`, shown only when
both are numbers), a primary Button (`upgradeLabel` → `onUpgrade`) and a secondary
dismiss Button (`dismissLabel` → `onDismiss`). Uses `Text`/`Button` from
`@/components/ui` and `useThemeColors` for the icon tint.

### 3. `organizations/SubscriptionGateProvider.tsx` (new — provider + context + hook)

- Holds modal state: `{ copy, usage, limit }` and open/closed, plus the
  `BottomSheetRef`.
- Renders one `<SubscriptionGateModal>` with that state.
- Provides context with an internal `open(state)` / `close()`.
- Exports **`useSubscriptionGate()`**, which calls `useEntitlements()` and returns
  `guard(resource, onAllowed, overrides?)`:
  ```ts
  function guard(resource, onAllowed, overrides?) {
    if (canAddResource(resource)) {
      onAllowed();
      return;
    }
    const sub = subscription; // from useEntitlements
    open({
      copy: resolveGateCopy(resource, overrides),
      usage: sub?.usage[resource],
      limit: sub?.limits[resource],
    });
  }
  ```
- **Placeholder upgrade handler** (internal): dismiss the modal and fire a
  `"Plan upgrades are coming soon"` toast (via the existing `ToastProvider`) so the
  button gives visible feedback, with a `// TODO: route to a plans screen when it
  exists` seam. No billing navigation is built.

### 4. `src/app/_layout.tsx` (modify)

Mount `<SubscriptionGateProvider>` wrapping `<RootNavigator />`, inside the
existing `AuthProvider` (so it sits within `QueryClientProvider`,
`BottomSheetModalProvider`, and `ToastProvider` — all of which it needs, and
`RootNavigator`/all screens can consume the hook):

```
QueryClientProvider > BottomSheetModalProvider > ToastProvider > AuthProvider
  > SubscriptionGateProvider > RootNavigator
```

## Call sites gated this iteration

### Add location — `src/app/(protected)/(tab1)/_layout.tsx`, `AddLocationButton`

Replace the declarative `<Link href="/locations/create">` with a `Pressable` whose
`onPress` guards, using `useRouter`:

```tsx
const router = useRouter();
const { guard } = useSubscriptionGate();
// onPress:
guard("locations", () => router.push("/locations/create"));
```
The accessibility label, icon, and styling are unchanged.

### Add catalog item — `src/features/inventory/components/ItemPicker.tsx`

`openCreate` currently calls `createSheetRef.current?.present()` directly. Wrap it:

```ts
const { guard } = useSubscriptionGate();
const openCreate = () =>
  guard("items", () => createSheetRef.current?.present());
```
At the item limit, tapping "Create new item" shows the gate instead of the create
sheet; the picker stays open behind it.

## Out of scope (documented, not built)

- **Subdivisions** — the API returns a subdivisions *limit* but no *usage* count,
  so `useEntitlements` can't evaluate it and `guard` can't gate it. The server 400
  remains the only enforcement. `CountedResource` deliberately excludes it, so
  `guard("subdivisions", …)` won't even typecheck.
- **Members** — no frontend invite flow exists yet; the copy is in the map, ready
  for a one-line `guard("members", …)` when an invite button lands.
- The real **billing/upgrade** destination — the CTA is a placeholder.
- **Billing status** (`past_due` / `canceled`) — this gate is limit-only, matching
  the earlier decision to keep `canAddResource` (limits) and `subscriptionActive`
  (billing) separate. A billing-state interstitial is a future, separate concern.

## Data flow

```
press add button → guard(resource, onAllowed)
  canAddResource? ── yes ─→ onAllowed() (navigate / present create sheet)
                  └─ no ──→ open modal { copy, usage, limit } ; onAllowed NOT called
modal: Upgrade → placeholder (toast + TODO) ; Not now → close (stay on origin screen)
```

## Testing

- **Pure unit test** — `organizations/__tests__/subscription-gate-copy.test.ts`:
  `resolveGateCopy` returns the correct default title/body per resource, includes
  the default button labels, and applies overrides (each field individually and
  combined) without dropping the others.
- **Manual verification** (needs a live session at the plan limit): press add
  location / create item while at the cap → modal appears, no navigation; dismiss →
  back on the origin screen; under the cap → create proceeds as before. Deferred to
  the human (matches the manual-test workflow).

## Files summary

| File | Change |
|---|---|
| `organizations/subscription-gate-copy.ts` | new — pure copy map + `resolveGateCopy` |
| `organizations/components/SubscriptionGateModal.tsx` | new — presentational BottomSheet |
| `organizations/SubscriptionGateProvider.tsx` | new — provider + context + `useSubscriptionGate` |
| `organizations/__tests__/subscription-gate-copy.test.ts` | new — pure tests |
| `src/app/_layout.tsx` | mount the provider |
| `src/app/(protected)/(tab1)/_layout.tsx` | `AddLocationButton` → `guard("locations", …)` |
| `src/features/inventory/components/ItemPicker.tsx` | `openCreate` → `guard("items", …)` |

---

## Revision 2026-07-16 — mechanism changed to a full-screen route

The final whole-branch review surfaced two blockers in the bottom-sheet + provider
design above, and the desired look changed to **full screen**. The gate is now a
**root-level `fullScreenModal` route**, not a bottom sheet.

**Why the change:**
- The item call sites (`ItemPicker`, inside `AddItemsScreen` / `AddParItemScreen`)
  run their own nested `BottomSheetModalProvider`; a root-mounted bottom sheet
  rendered *behind* those native modals (invisible on iOS/Android).
- The always-mounted provider called `useEntitlements()`, firing `GET /organizations/`
  while signed out.
- The user wants a full-screen presentation, not a bottom sheet.

A navigation screen has no portal, renders above everything (including nested
modals), and is only mounted when navigated to — fixing both blockers and giving
the full-screen look.

**Revised architecture (supersedes §Architecture components 2-4 above):**
- **Keep** `subscription-gate-copy.ts` (§1) unchanged — the pure `resolveGateCopy`.
- **Remove** `SubscriptionGateModal.tsx` and `SubscriptionGateProvider.tsx`.
- **Add** the route `src/app/subscription-gate.tsx` — a full-screen screen. Reads a
  `resource` param (+ optional copy-override params), reads usage/limit from the
  cached `useEntitlements()`, renders the icon/title/body/usage line + placeholder
  Upgrade button (dismiss + "coming soon" toast) and a "Not now" that does
  `router.back()`.
- **Register** it once in the **root** `Stack` (`src/app/_layout.tsx`), inside the
  `guard={signedIn && hasOrganization}` group, with
  `options={{ presentation: "fullScreenModal", headerShown: false }}`. Root-level =
  reachable from any tab and above the tab bar; **not** tab-specific.
- **`useSubscriptionGate()`** becomes a hook (no provider): uses `useRouter` +
  `useEntitlements`; `guard(resource, onAllowed, overrides?)` runs `onAllowed` when
  allowed, else `router.push({ pathname: "/subscription-gate", params: { resource, ...overrides } })`.
  Because it's only called at signed-in call sites, `useEntitlements` never runs
  while signed out (fixes blocker 2).
- **Call sites** (§Call sites) keep the same `guard("locations"/"items", onAllowed)`
  usage — only the import path changes.

**Typed routes:** `typedRoutes: true`, so after adding the route file the generated
`.expo/types/router.d.ts` must be regenerated (via the Expo dev server) before
`tsc` accepts the new pathname.
