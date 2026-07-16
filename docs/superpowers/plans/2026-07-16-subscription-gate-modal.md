# Subscription Gate Modal Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A single reusable "upgrade" gate that intercepts a resource-create action when the org is at its plan limit, showing a per-action modal instead of letting the user reach a form they can't submit.

**Architecture:** One `SubscriptionGateModal` (presentational BottomSheet) is mounted app-wide by a `SubscriptionGateProvider`. Call sites use `useSubscriptionGate().guard(resource, onAllowed, overrides?)`: under the limit it runs `onAllowed` (navigate / present a sheet); at the limit it opens the modal and never runs `onAllowed`. The modal is fully controlled (no data hooks) so the always-mounted provider never triggers a subscription fetch; the hook (used only in protected screens) reads `useEntitlements()` and hands the modal plain data.

**Tech Stack:** TypeScript, Expo/React Native, NativeWind, `@gorhom/bottom-sheet`, TanStack React Query, Jest (`jest-expo`).

## Global Constraints

- Reuse existing UI primitives: `BottomSheet` (`@/components/ui/BottomSheet`), `Button` (`label` + `variant` of `primary | secondary | tonal | ghost | danger`), `Text` (`variant` typographic + `tone` color: `default | muted | primary | …`). Colors via `useThemeColors()` or semantic classes — never hardcoded hex.
- Entitlement checks operate on `CountedResource` (`locations | items | members`) only. `subdivisions` is deliberately excluded and must not be gateable — `guard("subdivisions", …)` must not typecheck.
- `guard` runs `onAllowed` ONLY when allowed. When blocked it opens the modal and must NOT call `onAllowed` (no navigation for a blocked user).
- Permissive while loading: if the subscription isn't loaded, `canAddResource` returns `true`, so `guard` runs `onAllowed` (server 400 is the backstop).
- Terminology per the nomenclature skill: "location", "item", "member".
- Commit messages use Conventional Commits prefixes and MUST NOT contain a `Co-Authored-By: Claude` trailer.
- Verify: `npx tsc --noEmit`. Task 1 also `npm test -- subscription-gate-copy`. UI tasks also `npm run lint` on the touched files. Final task runs full `npm test`.

---

### Task 1: Copy resolver (pure, TDD)

**Files:**
- Create: `src/features/organizations/subscription-gate-copy.ts`
- Test: `src/features/organizations/__tests__/subscription-gate-copy.test.ts`

**Interfaces:**
- Consumes: `CountedResource` from `./types`.
- Produces: `GateCopy` interface (`title`, `body`, `upgradeLabel`, `dismissLabel`); `resolveGateCopy(resource: CountedResource, overrides?: Partial<GateCopy>): GateCopy` — consumed by Tasks 2 & 3.

- [ ] **Step 1: Write the failing tests**

Create `src/features/organizations/__tests__/subscription-gate-copy.test.ts`:

```ts
import { resolveGateCopy } from "../subscription-gate-copy";

describe("resolveGateCopy", () => {
  it("returns the default copy for locations", () => {
    const copy = resolveGateCopy("locations");
    expect(copy.title).toBe("Location limit reached");
    expect(copy.body).toContain("locations");
    expect(copy.upgradeLabel).toBe("Upgrade plan");
    expect(copy.dismissLabel).toBe("Not now");
  });

  it("returns distinct default copy per resource", () => {
    expect(resolveGateCopy("items").title).toBe("Item limit reached");
    expect(resolveGateCopy("members").title).toBe("Member limit reached");
  });

  it("applies a single override without dropping the other fields", () => {
    const copy = resolveGateCopy("items", { title: "Catalog is full" });
    expect(copy.title).toBe("Catalog is full");
    // untouched fields keep their defaults
    expect(copy.body).toContain("items");
    expect(copy.upgradeLabel).toBe("Upgrade plan");
    expect(copy.dismissLabel).toBe("Not now");
  });

  it("can override button labels too", () => {
    const copy = resolveGateCopy("locations", {
      upgradeLabel: "See plans",
      dismissLabel: "Cancel",
    });
    expect(copy.upgradeLabel).toBe("See plans");
    expect(copy.dismissLabel).toBe("Cancel");
    expect(copy.title).toBe("Location limit reached");
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- subscription-gate-copy`
Expected: FAIL — cannot find module `../subscription-gate-copy`.

- [ ] **Step 3: Write the implementation**

Create `src/features/organizations/subscription-gate-copy.ts`:

```ts
import type { CountedResource } from "./types";

/** Copy shown by the subscription gate modal for one blocked action. */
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

/**
 * Resolve the copy for a blocked resource action, letting a call site override
 * any field. Defaults come first so overrides win; untouched fields are kept.
 */
export function resolveGateCopy(
  resource: CountedResource,
  overrides?: Partial<GateCopy>,
): GateCopy {
  return { ...DEFAULTS[resource], ...BUTTON_DEFAULTS, ...overrides };
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- subscription-gate-copy`
Expected: PASS (all cases green).

- [ ] **Step 5: Commit**

```bash
git add src/features/organizations/subscription-gate-copy.ts src/features/organizations/__tests__/subscription-gate-copy.test.ts
git commit -m "feat: add subscription gate copy resolver"
```

---

### Task 2: Presentational gate modal

**Files:**
- Create: `src/features/organizations/components/SubscriptionGateModal.tsx`

**Interfaces:**
- Consumes: `GateCopy` (Task 1); `BottomSheet` / `BottomSheetRef`, `Button`, `Text`, `useThemeColors` (existing).
- Produces: `SubscriptionGateModal` component + `SubscriptionGateModalProps` (`ref`, `copy: GateCopy | null`, `usage?: number`, `limit?: number | null`, `onUpgrade: () => void`, `onDismiss: () => void`) — consumed by Task 3.

- [ ] **Step 1: Write the component**

Create `src/features/organizations/components/SubscriptionGateModal.tsx`:

```tsx
import { Sparkles } from "lucide-react-native";
import { type Ref } from "react";
import { View } from "react-native";

import { BottomSheet, type BottomSheetRef } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/hooks/useThemeColors";

import type { GateCopy } from "../subscription-gate-copy";

export interface SubscriptionGateModalProps {
  ref?: Ref<BottomSheetRef>;
  /** Copy for the current gate; null before the first open. */
  copy: GateCopy | null;
  /** Current usage / limit for the "X of Y used" line (optional). */
  usage?: number;
  limit?: number | null;
  onUpgrade: () => void;
  onDismiss: () => void;
}

/**
 * Presentational upgrade gate. Fully controlled — no data hooks — so the
 * always-mounted provider that renders it never triggers a subscription fetch.
 * Present/dismiss imperatively via the forwarded `ref`.
 */
export function SubscriptionGateModal({
  ref,
  copy,
  usage,
  limit,
  onUpgrade,
  onDismiss,
}: SubscriptionGateModalProps) {
  const colors = useThemeColors();
  const showUsage = typeof usage === "number" && typeof limit === "number";

  return (
    <BottomSheet ref={ref}>
      <View className="items-center gap-3">
        <Sparkles size={40} color={colors.primary} />
        <Text variant="h4" className="text-center">
          {copy?.title}
        </Text>
        <Text variant="body" tone="muted" className="text-center">
          {copy?.body}
        </Text>
        {showUsage ? (
          <Text variant="bodySmall" tone="muted" className="text-center">
            {usage} of {limit} used
          </Text>
        ) : null}
      </View>
      <View className="mt-6 gap-3">
        <Button
          label={copy?.upgradeLabel ?? "Upgrade plan"}
          variant="primary"
          onPress={onUpgrade}
        />
        <Button
          label={copy?.dismissLabel ?? "Not now"}
          variant="ghost"
          onPress={onDismiss}
        />
      </View>
    </BottomSheet>
  );
}
```

- [ ] **Step 2: Typecheck and lint**

Run: `npx tsc --noEmit && npm run lint -- src/features/organizations/components/SubscriptionGateModal.tsx`
Expected: PASS (no errors).

- [ ] **Step 3: Commit**

```bash
git add src/features/organizations/components/SubscriptionGateModal.tsx
git commit -m "feat: add presentational subscription gate modal"
```

---

### Task 3: Provider + `useSubscriptionGate` hook

**Files:**
- Create: `src/features/organizations/SubscriptionGateProvider.tsx`

**Interfaces:**
- Consumes: `useEntitlements` (`./hooks`), `resolveGateCopy` + `GateCopy` (Task 1), `SubscriptionGateModal` (Task 2), `useToast` (`@/components/ui/Toast`), `BottomSheetRef`, `CountedResource`.
- Produces: `SubscriptionGateProvider` component (wraps children, renders one modal); `useSubscriptionGate(): { guard }` where `guard(resource: CountedResource, onAllowed: () => void, overrides?: Partial<GateCopy>): void` — consumed by Tasks 4 & 5.

- [ ] **Step 1: Write the provider + hook**

Create `src/features/organizations/SubscriptionGateProvider.tsx`:

```tsx
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { type BottomSheetRef } from "@/components/ui/BottomSheet";
import { useToast } from "@/components/ui/Toast";

import { SubscriptionGateModal } from "./components/SubscriptionGateModal";
import { useEntitlements } from "./hooks";
import { resolveGateCopy, type GateCopy } from "./subscription-gate-copy";
import type { CountedResource } from "./types";

interface GateState {
  copy: GateCopy;
  usage?: number;
  limit?: number | null;
}

interface SubscriptionGateContextValue {
  /**
   * Run `onAllowed` when the org can add another `resource`; otherwise open the
   * upgrade gate and do NOT run `onAllowed`. `overrides` customize the modal
   * copy for this call site.
   */
  guard: (
    resource: CountedResource,
    onAllowed: () => void,
    overrides?: Partial<GateCopy>,
  ) => void;
}

const SubscriptionGateContext =
  createContext<SubscriptionGateContextValue | null>(null);

/**
 * Mounts one shared upgrade-gate modal and exposes `useSubscriptionGate`. Place
 * it inside the QueryClient / BottomSheetModal / Toast providers so the hook can
 * read entitlements and the modal can present.
 */
export function SubscriptionGateProvider({
  children,
}: {
  children: ReactNode;
}) {
  const modalRef = useRef<BottomSheetRef>(null);
  const [state, setState] = useState<GateState | null>(null);
  const { canAddResource, subscription } = useEntitlements();
  const { show } = useToast();

  const guard = useCallback(
    (
      resource: CountedResource,
      onAllowed: () => void,
      overrides?: Partial<GateCopy>,
    ) => {
      if (canAddResource(resource)) {
        onAllowed();
        return;
      }
      setState({
        copy: resolveGateCopy(resource, overrides),
        usage: subscription?.usage[resource],
        limit: subscription?.limits[resource],
      });
      modalRef.current?.present();
    },
    [canAddResource, subscription],
  );

  const handleUpgrade = useCallback(() => {
    // TODO: route to a plans screen when one exists.
    modalRef.current?.dismiss();
    show({ message: "Plan upgrades are coming soon", variant: "info" });
  }, [show]);

  const handleDismiss = useCallback(() => modalRef.current?.dismiss(), []);

  const value = useMemo(() => ({ guard }), [guard]);

  return (
    <SubscriptionGateContext.Provider value={value}>
      {children}
      <SubscriptionGateModal
        ref={modalRef}
        copy={state?.copy ?? null}
        usage={state?.usage}
        limit={state?.limit}
        onUpgrade={handleUpgrade}
        onDismiss={handleDismiss}
      />
    </SubscriptionGateContext.Provider>
  );
}

/** Access the shared subscription gate. Must be under a `SubscriptionGateProvider`. */
export function useSubscriptionGate(): SubscriptionGateContextValue {
  const ctx = useContext(SubscriptionGateContext);
  if (!ctx) {
    throw new Error(
      "useSubscriptionGate must be used within a SubscriptionGateProvider",
    );
  }
  return ctx;
}
```

- [ ] **Step 2: Typecheck and lint**

Run: `npx tsc --noEmit && npm run lint -- src/features/organizations/SubscriptionGateProvider.tsx`
Expected: PASS (no errors).

- [ ] **Step 3: Commit**

```bash
git add src/features/organizations/SubscriptionGateProvider.tsx
git commit -m "feat: add subscription gate provider and useSubscriptionGate hook"
```

---

### Task 4: Mount the provider at the app root

**Files:**
- Modify: `src/app/_layout.tsx` — add the import and wrap `<RootNavigator />` (currently at lines 93-96, inside `<AuthProvider>`)

**Interfaces:**
- Consumes: `SubscriptionGateProvider` (Task 3).
- Produces: nothing new — makes `useSubscriptionGate` available to all screens.

- [ ] **Step 1: Add the import**

In `src/app/_layout.tsx`, add with the other feature imports (near line 20-22):

```ts
import { SubscriptionGateProvider } from "@/features/organizations/SubscriptionGateProvider";
```

- [ ] **Step 2: Wrap RootNavigator**

The current tree is:

```tsx
<AuthProvider>
  <RootNavigator />
</AuthProvider>
```

Change it to (provider sits inside AuthProvider — within QueryClient / BottomSheetModal / Toast — so the hook reads entitlements and the modal can present):

```tsx
<AuthProvider>
  <SubscriptionGateProvider>
    <RootNavigator />
  </SubscriptionGateProvider>
</AuthProvider>
```

Leave any comment lines between `<RootNavigator />` and `</AuthProvider>` in place, just inside the new wrapper.

- [ ] **Step 3: Typecheck and lint**

Run: `npx tsc --noEmit && npm run lint -- src/app/_layout.tsx`
Expected: PASS (no errors).

- [ ] **Step 4: Commit**

```bash
git add src/app/_layout.tsx
git commit -m "feat: mount subscription gate provider at app root"
```

---

### Task 5: Gate the add-location and add-item call sites

**Files:**
- Modify: `src/app/(protected)/(tab1)/_layout.tsx` — `AddLocationButton` (lines ~89-104)
- Modify: `src/features/inventory/components/ItemPicker.tsx` — `openCreate` (lines ~99-102)

**Interfaces:**
- Consumes: `useSubscriptionGate` (Task 3), `useRouter` (expo-router).
- Produces: nothing new — behavioral change (blocked users see the gate instead of the form).

- [ ] **Step 1: Gate the add-location header button**

In `src/app/(protected)/(tab1)/_layout.tsx`:

Update the imports — replace `Link` usage with `useRouter`, and add the hook. The current import line 1 is `import { Link, Stack } from "expo-router";`. Change to:

```ts
import { Stack, useRouter } from "expo-router";
```

Add near the other `@/` imports (with lines 5-6):

```ts
import { useSubscriptionGate } from "@/features/organizations/SubscriptionGateProvider";
```

Replace the `AddLocationButton` body (the `<Link href="/locations/create" asChild>…</Link>` wrapper) with a guarded `Pressable`:

```tsx
/** Header action that gate-checks, then opens the create-location screen. */
function AddLocationButton() {
  const colors = useThemeColors();
  const router = useRouter();
  const { guard } = useSubscriptionGate();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Add location"
      hitSlop={8}
      className="p-1 active:opacity-60"
      onPress={() =>
        guard("locations", () => router.push("/locations/create"))
      }
    >
      <Plus size={24} color={colors.primary} />
    </Pressable>
  );
}
```

(If `Link` is no longer referenced anywhere else in the file after this change, remove it from the import — tsc/lint will flag it if it lingers unused.)

- [ ] **Step 2: Gate the create-item trigger in ItemPicker**

In `src/features/inventory/components/ItemPicker.tsx`, add the import with the other `@/` imports (near line 15):

```ts
import { useSubscriptionGate } from "@/features/organizations/SubscriptionGateProvider";
```

Inside the `ItemPicker` component body (near where `createSheetRef` is declared, ~line 48), get the guard:

```ts
const { guard } = useSubscriptionGate();
```

Change `openCreate` (currently presents the create sheet, then dismisses the picker) to guard first — when blocked, neither the create sheet nor the picker-dismiss runs, so the picker stays open behind the gate:

```ts
const openCreate = () =>
  guard("items", () => {
    createSheetRef.current?.present();
    sheetRef.current?.dismiss();
  });
```

- [ ] **Step 3: Typecheck, lint, and run the full suite**

Run: `npx tsc --noEmit && npm run lint -- "src/app/(protected)/(tab1)/_layout.tsx" src/features/inventory/components/ItemPicker.tsx && npm test`
Expected: PASS — typecheck clean, lint clean, all existing tests plus the copy-resolver tests green.

- [ ] **Step 4: Commit**

```bash
git add "src/app/(protected)/(tab1)/_layout.tsx" src/features/inventory/components/ItemPicker.tsx
git commit -m "feat: gate add-location and add-item actions behind the plan limit"
```

---

## Self-Review

**Spec coverage:**
- `resolveGateCopy` pure resolver + defaults per resource + override merge (§1) → Task 1 (TDD). ✓
- Presentational `SubscriptionGateModal` (BottomSheet, icon, title/body, optional usage line, upgrade + dismiss buttons), no data hooks (§2) → Task 2. ✓
- `SubscriptionGateProvider` + `useSubscriptionGate` + `guard` semantics (allowed → onAllowed; blocked → open, no onAllowed) + placeholder upgrade (toast + TODO) (§3) → Task 3. ✓
- Mount provider inside QueryClient/BottomSheetModal/Toast/Auth (§4) → Task 4. ✓
- Gate add-location (Link → guarded Pressable) and add-item (`openCreate`) call sites (§Call sites) → Task 5. ✓
- Subdivisions un-gateable / members deferred (§Out of scope) → enforced by `CountedResource` type (Task 1 uses it; `guard` is typed to it). ✓
- Pure test on `resolveGateCopy` (§Testing) → Task 1. Manual verification deferred to human. ✓

**Placeholder scan:** No TBD/TODO in steps except the intentional in-code `// TODO: route to a plans screen` seam (per spec). Every code step shows complete code; commands have expected output.

**Type consistency:** `GateCopy`, `resolveGateCopy`, `CountedResource` defined in Task 1 and used verbatim in Tasks 2-3. `SubscriptionGateModalProps` shape in Task 2 matches how Task 3 renders `<SubscriptionGateModal>`. `guard(resource, onAllowed, overrides?)` signature identical across Tasks 3, 4, 5. `useSubscriptionGate` import path (`@/features/organizations/SubscriptionGateProvider`) identical across Tasks 4 & 5.
