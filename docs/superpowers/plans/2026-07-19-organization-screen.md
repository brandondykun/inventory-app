# OrganizationScreen Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the Organization tab's dashboard screen — an alerts summary, current-plan card, and plan-usage rows — with placeholder destinations wired for navigation.

**Architecture:** A `ScrollView` dashboard (`OrganizationScreen`) composes three presentational cards/sections fed by three React Query hooks (`useActiveOrganization`, `useSubscriptionQuery`, and a new `useOrgAlertSummaryQuery`). All display logic that can be tested is extracted into pure helper modules (`alert-summary.ts`, `plan-usage.ts`) and unit-tested; components are thin. Secondary screens are text placeholders.

**Tech Stack:** Expo Router (file-based routes), React Native + NativeWind (Tailwind classes), TanStack React Query, TypeScript, Jest (pure-logic tests only — this repo has no component-render test infra).

## Global Constraints

- **Expo v56** — read the exact versioned docs at https://docs.expo.dev/versions/v56.0.0/ before writing framework code (per `AGENTS.md`).
- **Web is a first-class target** — styling must render on web + mobile. Use flexbox/`gap`/`flexGrow` (all cross-platform-safe); no fixed native-only shadows or gestures.
- **Theming** — apply color via semantic Tailwind classes (`bg-card`, `border-border`, `bg-primary-muted`, `bg-error-soft`, `text-primary`, `rounded-brand-card/-input`, etc.); use `useThemeColors()` only for imperative color props (icon `color`, inline `backgroundColor`). Never hardcode hex or `bg-blue-*`.
- **Nomenclature/icons** — consume domain icons from the `@/components/icons` registry, not lucide directly. Canonical labels: **Team members**, **Locations**, **Items**, **Unit types**, **Units of measure**.
- **Data-fetching layering** — `api.ts` (typed fetch fns) → `queries.ts` (`useQuery` hooks + `organizationKeys`) → screen. Never fetch in components.
- **Commits** — Conventional Commits prefixes (`feat:`, etc.). **Do NOT add a `Co-Authored-By: Claude` trailer.**
- **Verify commands:** `npx tsc --noEmit` (typecheck), `npm run lint`, `npm test`.

## File Structure

**Create:**
- `src/features/organizations/alert-summary.ts` — pure alert-breakdown derivations
- `src/features/organizations/plan-usage.ts` — pure usage-row derivation
- `src/features/organizations/__tests__/alert-summary.test.ts`
- `src/features/organizations/__tests__/plan-usage.test.ts`
- `src/features/organizations/components/UsageBar.tsx`
- `src/features/organizations/components/AlertsSummaryCard.tsx`
- `src/features/organizations/components/CurrentPlanCard.tsx`
- `src/features/organizations/components/PlanUsageRow.tsx`
- `src/features/organizations/components/PlanUsageSection.tsx`
- `src/features/organizations/screens/OrganizationScreen.tsx`
- `src/app/(protected)/(tab2)/manage-plan.tsx`
- `src/app/(protected)/(tab2)/alerts.tsx`
- `src/app/(protected)/(tab2)/members.tsx`
- `src/app/(protected)/(tab2)/unit-types.tsx`
- `src/app/(protected)/(tab2)/units-of-measure.tsx`

**Modify:**
- `src/features/organizations/types.ts` — add `AlertSummary`
- `src/features/organizations/api.ts` — add `fetchAlertSummary`
- `src/features/organizations/queries.ts` — add `useOrgAlertSummaryQuery` + `alertSummary` key
- `src/components/icons.ts` — add `MembersIcon`, `PlanIcon`, `UnitTypeIcon`, `UnitOfMeasureIcon`
- `src/app/(protected)/(tab2)/index.tsx` — re-export `OrganizationScreen`

**Testing note:** The spec mentioned component/screen render tests. This repo has **no** component-test infrastructure (no `@testing-library/react-native`, no `.test.tsx`). Per "follow existing patterns," presentation logic is extracted to pure helpers and unit-tested (Tasks 1–2); components/screen are verified via typecheck, lint, and a manual app run (Task 8).

---

### Task 1: Alerts data layer & derivations

**Files:**
- Modify: `src/features/organizations/types.ts` (append `AlertSummary`)
- Modify: `src/features/organizations/api.ts` (add `fetchAlertSummary`)
- Modify: `src/features/organizations/queries.ts` (add key + hook)
- Create: `src/features/organizations/alert-summary.ts`
- Test: `src/features/organizations/__tests__/alert-summary.test.ts`

**Interfaces:**
- Consumes: `apiClient` (`@/api/client`), `useQuery` (`@tanstack/react-query`).
- Produces:
  - `interface AlertSummary { out_of_stock_count; below_par_count; expiring_soon_count; total_count; locations_affected_count: number }`
  - `fetchAlertSummary(orgId: string): Promise<AlertSummary>`
  - `useOrgAlertSummaryQuery(orgId: string | undefined)` (React Query result)
  - `organizationKeys.alertSummary(orgId: string)`
  - `alertSegments(summary: AlertSummary): AlertSegment[]` where `AlertSegment = { key: "out_of_stock" | "below_par" | "expiring_soon"; label: string; count: number; fraction: number }`
  - `hasAlerts(summary: AlertSummary): boolean`

- [ ] **Step 1: Write the failing test**

Create `src/features/organizations/__tests__/alert-summary.test.ts`:

```ts
import { alertSegments, hasAlerts } from "../alert-summary";
import type { AlertSummary } from "../types";

function makeSummary(over: Partial<AlertSummary> = {}): AlertSummary {
  return {
    out_of_stock_count: 0,
    below_par_count: 0,
    expiring_soon_count: 0,
    total_count: 0,
    locations_affected_count: 0,
    ...over,
  };
}

describe("hasAlerts", () => {
  it("is false when the total is zero", () => {
    expect(hasAlerts(makeSummary())).toBe(false);
  });

  it("is true when the total is positive", () => {
    expect(hasAlerts(makeSummary({ total_count: 3 }))).toBe(true);
  });
});

describe("alertSegments", () => {
  it("returns the three categories in display order", () => {
    expect(alertSegments(makeSummary()).map((s) => s.key)).toEqual([
      "out_of_stock",
      "below_par",
      "expiring_soon",
    ]);
  });

  it("computes each category's fraction of the total", () => {
    const segs = alertSegments(
      makeSummary({
        out_of_stock_count: 5,
        below_par_count: 8,
        expiring_soon_count: 4,
        total_count: 17,
      }),
    );
    expect(segs[0].count).toBe(5);
    expect(segs[0].fraction).toBeCloseTo(5 / 17);
    expect(segs[1].fraction).toBeCloseTo(8 / 17);
    expect(segs[2].fraction).toBeCloseTo(4 / 17);
  });

  it("uses zero fractions when there are no alerts (no divide-by-zero)", () => {
    expect(alertSegments(makeSummary()).every((s) => s.fraction === 0)).toBe(
      true,
    );
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm test -- alert-summary`
Expected: FAIL — cannot find module `../alert-summary` (and `AlertSummary` not exported from `../types`).

- [ ] **Step 3: Add the `AlertSummary` type**

Append to `src/features/organizations/types.ts`:

```ts
/**
 * Org-wide alert counts for the dashboard summary card. Mirrors
 * `GET /api/organizations/<org_id>/alerts/summary/`. The three category counts
 * are mutually exclusive on their axes and add up to `total_count`.
 */
export interface AlertSummary {
  out_of_stock_count: number;
  below_par_count: number;
  expiring_soon_count: number;
  total_count: number;
  locations_affected_count: number;
}
```

- [ ] **Step 4: Create the pure derivations**

Create `src/features/organizations/alert-summary.ts`:

```ts
import type { AlertSummary } from "./types";

/** One category of the alerts breakdown, with its share of the total. */
export interface AlertSegment {
  key: "out_of_stock" | "below_par" | "expiring_soon";
  label: string;
  count: number;
  /** Share of `total_count`, in `0..1`. `0` when there are no alerts. */
  fraction: number;
}

/** Whether the org has any alerts to surface. */
export function hasAlerts(summary: AlertSummary): boolean {
  return summary.total_count > 0;
}

/**
 * The three alert categories with their proportional share of the total, in
 * display order (out of stock → below par → expiring). Fractions sum to ~1 when
 * there is at least one alert, and are all `0` when the org is clear (guards the
 * divide-by-zero).
 */
export function alertSegments(summary: AlertSummary): AlertSegment[] {
  const total = summary.total_count;
  const frac = (n: number) => (total > 0 ? n / total : 0);
  return [
    {
      key: "out_of_stock",
      label: "Out of stock",
      count: summary.out_of_stock_count,
      fraction: frac(summary.out_of_stock_count),
    },
    {
      key: "below_par",
      label: "Below par",
      count: summary.below_par_count,
      fraction: frac(summary.below_par_count),
    },
    {
      key: "expiring_soon",
      label: "Expiring",
      count: summary.expiring_soon_count,
      fraction: frac(summary.expiring_soon_count),
    },
  ];
}
```

- [ ] **Step 5: Add the fetch fn**

In `src/features/organizations/api.ts`, add `AlertSummary` to the type import and append the function:

```ts
/** Fetch the org-wide alert counts for the dashboard summary card. */
export async function fetchAlertSummary(orgId: string): Promise<AlertSummary> {
  const { data } = await apiClient.get<AlertSummary>(
    `/api/organizations/${orgId}/alerts/summary/`,
  );
  return data;
}
```

- [ ] **Step 6: Add the query key + hook**

In `src/features/organizations/queries.ts`, add `fetchAlertSummary` to the `./api` import, add the key, and append the hook:

```ts
// add inside organizationKeys:
  alertSummary: (orgId: string) =>
    [...organizationKeys.all, "alert-summary", orgId] as const,
```

```ts
/**
 * The active org's alert summary (out-of-stock / below-par / expiring counts).
 * Idle until `orgId` is known, mirroring `useSubscriptionQuery`. Renders behind
 * the card's own loading/empty state until the backend endpoint ships.
 */
export function useOrgAlertSummaryQuery(orgId: string | undefined) {
  return useQuery({
    queryKey: organizationKeys.alertSummary(orgId ?? ""),
    queryFn: () => fetchAlertSummary(orgId as string),
    enabled: !!orgId,
  });
}
```

- [ ] **Step 7: Run the test to verify it passes**

Run: `npm test -- alert-summary`
Expected: PASS (all cases). Then `npx tsc --noEmit` → no errors.

- [ ] **Step 8: Commit**

```bash
git add src/features/organizations/types.ts src/features/organizations/api.ts src/features/organizations/queries.ts src/features/organizations/alert-summary.ts src/features/organizations/__tests__/alert-summary.test.ts
git commit -m "feat: add org alert-summary data layer and derivations"
```

---

### Task 2: Plan-usage row derivation

**Files:**
- Create: `src/features/organizations/plan-usage.ts`
- Test: `src/features/organizations/__tests__/plan-usage.test.ts`

**Interfaces:**
- Consumes: `isAtLimit` (`./entitlements`), `Subscription` + `CountedResource` (`./types`).
- Produces: `usageRow(sub: Subscription, r: CountedResource): UsageRow` where `UsageRow = { used: number; limit: number | null; atLimit: boolean; capLabel: string }`.

- [ ] **Step 1: Write the failing test**

Create `src/features/organizations/__tests__/plan-usage.test.ts`:

```ts
import { usageRow } from "../plan-usage";
import type { Subscription } from "../types";

function makeSub(over: Partial<Subscription> = {}): Subscription {
  return {
    plan: { tier: "free", name: "Free" },
    status: "active",
    limits: {
      locations: 1,
      items: 25,
      members: 3,
      units_of_measure: 5,
      unit_types: 2,
      subdivisions: 2,
      items_per_unit: 10,
    },
    usage: {
      locations: 1,
      items: 18,
      members: 3,
      units_of_measure: 4,
      unit_types: 2,
    },
    ...over,
  };
}

describe("usageRow", () => {
  it("reads usage and limit for a resource", () => {
    const row = usageRow(makeSub(), "items");
    expect(row.used).toBe(18);
    expect(row.limit).toBe(25);
    expect(row.capLabel).toBe("25");
    expect(row.atLimit).toBe(false);
  });

  it("flags a resource that has reached its cap", () => {
    expect(usageRow(makeSub(), "members").atLimit).toBe(true);
  });

  it("renders an unlimited (null) cap as ∞ and is never at-limit", () => {
    const base = makeSub();
    const sub = makeSub({ limits: { ...base.limits, items: null } });
    const row = usageRow(sub, "items");
    expect(row.capLabel).toBe("∞");
    expect(row.atLimit).toBe(false);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm test -- plan-usage`
Expected: FAIL — cannot find module `../plan-usage`.

- [ ] **Step 3: Write the implementation**

Create `src/features/organizations/plan-usage.ts`:

```ts
import { isAtLimit } from "./entitlements";
import type { CountedResource, Subscription } from "./types";

/** Resolved display data for one plan-usage row. */
export interface UsageRow {
  used: number;
  limit: number | null;
  /** `true` when usage has reached a finite cap. */
  atLimit: boolean;
  /** Right-side cap label: the number, or "∞" when unlimited. */
  capLabel: string;
}

/**
 * Pull one resource's usage + limit out of the subscription and derive what the
 * row renders. Reuses the entitlement limit rule (`isAtLimit`) so the dashboard
 * and the add-gates never disagree about "at cap".
 */
export function usageRow(sub: Subscription, r: CountedResource): UsageRow {
  const limit = sub.limits[r];
  return {
    used: sub.usage[r],
    limit,
    atLimit: isAtLimit(sub, r),
    capLabel: limit === null ? "∞" : String(limit),
  };
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm test -- plan-usage`
Expected: PASS. Then `npx tsc --noEmit` → no errors.

- [ ] **Step 5: Commit**

```bash
git add src/features/organizations/plan-usage.ts src/features/organizations/__tests__/plan-usage.test.ts
git commit -m "feat: add plan-usage row derivation helper"
```

---

### Task 3: Icon registry additions

**Files:**
- Modify: `src/components/icons.ts`

**Interfaces:**
- Produces: `MembersIcon`, `PlanIcon`, `UnitTypeIcon`, `UnitOfMeasureIcon` (all `AppIcon`).

- [ ] **Step 1: Add the lucide imports**

In `src/components/icons.ts`, extend the existing `lucide-react-native` import to also include `Award`, `Ruler`, `Shapes`, `Users` (keep the list alphabetized as it is now).

- [ ] **Step 2: Add the registry entries**

Append at the end of `src/components/icons.ts`:

```ts
// Organization / plan management
export const MembersIcon: AppIcon = Users;
export const PlanIcon: AppIcon = Award;
export const UnitTypeIcon: AppIcon = Shapes; // matches the unit-type creation UI
export const UnitOfMeasureIcon: AppIcon = Ruler;
```

- [ ] **Step 3: Update the nomenclature reference**

In `.ai/skills/nomenclature/SKILL.md`, add rows to the Icons table so the registry and docs stay in sync:

```md
| Team members | `MembersIcon` | `Users` |
| Plan / billing | `PlanIcon` | `Award` |
| Unit type | `UnitTypeIcon` | `Shapes` |
| Unit of measure | `UnitOfMeasureIcon` | `Ruler` |
```

- [ ] **Step 4: Verify**

Run: `npx tsc --noEmit` → no errors. Run: `npm run lint` → clean.

- [ ] **Step 5: Commit**

```bash
git add src/components/icons.ts .ai/skills/nomenclature/SKILL.md
git commit -m "feat: add member, plan, unit-type, and unit-of-measure icons"
```

---

### Task 4: UsageBar + AlertsSummaryCard

**Files:**
- Create: `src/features/organizations/components/UsageBar.tsx`
- Create: `src/features/organizations/components/AlertsSummaryCard.tsx`

**Interfaces:**
- Consumes: `AlertSummary` (`../types`), `alertSegments` + `hasAlerts` (`../alert-summary`), `Text` (`@/components/ui/Text`), `useThemeColors`.
- Produces:
  - `UsageBar({ segments }: { segments: UsageBarSegment[] })`, `UsageBarSegment = { fraction: number; color: string }`
  - `AlertsSummaryCard({ summary, isPending, isError, onPress })` with props `{ summary: AlertSummary | undefined; isPending: boolean; isError: boolean; onPress: () => void }`

- [ ] **Step 1: Create `UsageBar`**

Create `src/features/organizations/components/UsageBar.tsx`:

```tsx
import { View } from "react-native";

/** One proportional slice of a `UsageBar`. */
export interface UsageBarSegment {
  /** Share of the bar, in `0..1`. */
  fraction: number;
  /** Resolved color (from `useThemeColors`). */
  color: string;
}

/**
 * A thin horizontal bar split into proportional colored segments over a track.
 * A small gap keeps adjacent same-colored segments legible. Zero-fraction
 * segments render nothing; with no positive segment the empty track shows.
 */
export function UsageBar({ segments }: { segments: UsageBarSegment[] }) {
  return (
    <View className="h-2 flex-row gap-0.5 overflow-hidden rounded-full bg-surface-strong">
      {segments.map((seg, i) =>
        seg.fraction > 0 ? (
          <View
            key={i}
            className="rounded-full"
            style={{ flexGrow: seg.fraction, backgroundColor: seg.color }}
          />
        ) : null,
      )}
    </View>
  );
}
```

- [ ] **Step 2: Create `AlertsSummaryCard`**

Create `src/features/organizations/components/AlertsSummaryCard.tsx`:

```tsx
import { TriangleAlert } from "lucide-react-native";
import { ActivityIndicator, Pressable, View } from "react-native";

import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/hooks/useThemeColors";

import { alertSegments, hasAlerts } from "../alert-summary";
import type { AlertSummary } from "../types";
import { UsageBar } from "./UsageBar";

interface AlertsSummaryCardProps {
  summary: AlertSummary | undefined;
  isPending: boolean;
  isError: boolean;
  onPress: () => void;
}

/** Dashboard card summarizing the org's open inventory alerts. */
export function AlertsSummaryCard({
  summary,
  isPending,
  isError,
  onPress,
}: AlertsSummaryCardProps) {
  const colors = useThemeColors();

  // Category → color. Expiring shares the amber warning tone with below-par per
  // the approved design; the labeled chips disambiguate the two.
  const segmentColor: Record<string, string> = {
    out_of_stock: colors.error,
    below_par: colors.warning,
    expiring_soon: colors.warning,
  };

  function renderBody() {
    if (isPending) {
      return (
        <View className="h-20 items-center justify-center">
          <ActivityIndicator color={colors.primary} />
        </View>
      );
    }
    if (isError || !summary) {
      return <Text tone="muted">Couldn’t load alerts right now.</Text>;
    }
    if (!hasAlerts(summary)) {
      return (
        <View className="flex-row items-center gap-3">
          <View className="h-12 w-12 items-center justify-center rounded-brand-input bg-success-soft">
            <TriangleAlert size={22} color={colors.success} />
          </View>
          <View className="flex-1">
            <Text variant="title">No alerts need attention</Text>
            <Text variant="bodySmall" tone="muted">
              Everything’s in good shape.
            </Text>
          </View>
        </View>
      );
    }

    const segments = alertSegments(summary);
    const locations = summary.locations_affected_count;
    return (
      <View className="gap-3">
        <View className="flex-row items-center gap-3">
          <View className="h-12 w-12 items-center justify-center rounded-brand-input bg-error-soft">
            <TriangleAlert size={22} color={colors.error} />
          </View>
          <View className="flex-1">
            <View className="flex-row flex-wrap items-baseline gap-1.5">
              <Text variant="h3">{summary.total_count}</Text>
              <Text variant="title">alerts need attention</Text>
            </View>
            <Text variant="bodySmall" tone="muted">
              Across {locations} {locations === 1 ? "location" : "locations"}
            </Text>
          </View>
        </View>
        <UsageBar
          segments={segments.map((s) => ({
            fraction: s.fraction,
            color: segmentColor[s.key],
          }))}
        />
        <View className="flex-row flex-wrap gap-x-4 gap-y-1">
          {segments.map((s) => (
            <View key={s.key} className="flex-row items-center gap-1.5">
              <View
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: segmentColor[s.key] }}
              />
              <Text variant="label">{s.count}</Text>
              <Text variant="bodySmall" tone="muted">
                {s.label}
              </Text>
            </View>
          ))}
        </View>
      </View>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="View alerts"
      className="rounded-brand-card border border-border bg-card p-4 active:opacity-70"
    >
      {renderBody()}
    </Pressable>
  );
}
```

- [ ] **Step 3: Verify**

Run: `npx tsc --noEmit` → no errors. Run: `npm run lint` → clean.

- [ ] **Step 4: Commit**

```bash
git add src/features/organizations/components/UsageBar.tsx src/features/organizations/components/AlertsSummaryCard.tsx
git commit -m "feat: add alerts summary card and usage bar"
```

---

### Task 5: CurrentPlanCard

**Files:**
- Create: `src/features/organizations/components/CurrentPlanCard.tsx`

**Interfaces:**
- Consumes: `HIGHLIGHT_SURFACE` (`@/components/ui/Callout`), `PlanIcon` (`@/components/icons`), `Text`, `useThemeColors`.
- Produces: `CurrentPlanCard({ planName, onPress }: { planName: string | undefined; onPress: () => void })`.

- [ ] **Step 1: Create the component**

Create `src/features/organizations/components/CurrentPlanCard.tsx`:

```tsx
import { ChevronRight } from "lucide-react-native";
import { Pressable, View } from "react-native";

import { PlanIcon } from "@/components/icons";
import { HIGHLIGHT_SURFACE } from "@/components/ui/Callout";
import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/hooks/useThemeColors";

interface CurrentPlanCardProps {
  planName: string | undefined;
  onPress: () => void;
}

/** Highlighted card showing the org's current plan; taps to plan management. */
export function CurrentPlanCard({ planName, onPress }: CurrentPlanCardProps) {
  const colors = useThemeColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Manage plan"
      className={`flex-row items-center gap-3 rounded-brand-card border p-4 active:opacity-70 ${HIGHLIGHT_SURFACE}`}
    >
      <View className="h-12 w-12 items-center justify-center rounded-brand-input bg-primary-muted">
        <PlanIcon size={22} color={colors.primary} />
      </View>
      <View className="flex-1">
        <Text variant="overline" tone="muted">
          Current plan
        </Text>
        <Text variant="title">{planName ?? "—"}</Text>
      </View>
      <View className="flex-row items-center gap-1">
        <Text variant="label" tone="primary">
          Manage plan
        </Text>
        <ChevronRight size={18} color={colors.primary} />
      </View>
    </Pressable>
  );
}
```

- [ ] **Step 2: Verify**

Run: `npx tsc --noEmit` → no errors. Run: `npm run lint` → clean.

- [ ] **Step 3: Commit**

```bash
git add src/features/organizations/components/CurrentPlanCard.tsx
git commit -m "feat: add current plan card"
```

---

### Task 6: PlanUsageRow + PlanUsageSection

**Files:**
- Create: `src/features/organizations/components/PlanUsageRow.tsx`
- Create: `src/features/organizations/components/PlanUsageSection.tsx`

**Interfaces:**
- Consumes: `usageRow` (`../plan-usage`), `Subscription` + `CountedResource` (`../types`), the icon registry, `Text`, `useThemeColors`.
- Produces:
  - `PlanUsageRow(props)` with `{ icon: ReactNode; label: string; subtitle: string; used: number; capLabel: string; atLimit: boolean; onPress?: () => void }`
  - `PlanUsageSection({ subscription, onManageMembers, onManageUnitTypes, onManageUnitsOfMeasure })`

- [ ] **Step 1: Create `PlanUsageRow`**

Create `src/features/organizations/components/PlanUsageRow.tsx`:

```tsx
import { ChevronRight } from "lucide-react-native";
import { type ReactNode } from "react";
import { Pressable, View } from "react-native";

import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/hooks/useThemeColors";

interface PlanUsageRowProps {
  /** Leading icon element; set its own `size`/`color`. */
  icon: ReactNode;
  label: string;
  subtitle: string;
  used: number;
  /** Right-side cap label ("25", "∞"). */
  capLabel: string;
  atLimit: boolean;
  /** Omit to render a static (display-only) row with no chevron. */
  onPress?: () => void;
}

/**
 * One plan-usage row: leading icon tile, label + subtitle, and a `used / cap`
 * readout. Interactive (with a chevron) only when `onPress` is provided.
 */
export function PlanUsageRow({
  icon,
  label,
  subtitle,
  used,
  capLabel,
  atLimit,
  onPress,
}: PlanUsageRowProps) {
  const colors = useThemeColors();

  const content = (
    <View className="flex-row items-center gap-3 px-4 py-3.5">
      <View className="h-10 w-10 items-center justify-center rounded-brand-input bg-primary-muted">
        {icon}
      </View>
      <View className="flex-1">
        <Text variant="label">{label}</Text>
        <Text variant="caption" tone="muted">
          {subtitle}
        </Text>
      </View>
      <View className="flex-row items-baseline">
        <Text variant="title" tone={atLimit ? "warning" : "default"}>
          {used}
        </Text>
        <Text variant="body" tone="muted">
          {" / "}
          {capLabel}
        </Text>
      </View>
      {onPress ? <ChevronRight size={18} color={colors.textMuted} /> : null}
    </View>
  );

  if (!onPress) return content;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Manage ${label}`}
      className="active:opacity-70 hover:bg-surface"
    >
      {content}
    </Pressable>
  );
}
```

- [ ] **Step 2: Create `PlanUsageSection`**

Create `src/features/organizations/components/PlanUsageSection.tsx`:

```tsx
import { Fragment } from "react";
import { View } from "react-native";

import {
  ItemIcon,
  LocationIcon,
  MembersIcon,
  UnitOfMeasureIcon,
  UnitTypeIcon,
  type AppIcon,
} from "@/components/icons";
import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/hooks/useThemeColors";

import { usageRow } from "../plan-usage";
import type { CountedResource, Subscription } from "../types";
import { PlanUsageRow } from "./PlanUsageRow";

interface PlanUsageSectionProps {
  subscription: Subscription;
  onManageMembers: () => void;
  onManageUnitTypes: () => void;
  onManageUnitsOfMeasure: () => void;
}

interface RowConfig {
  resource: CountedResource;
  label: string;
  subtitle: string;
  Icon: AppIcon;
}

const ROWS: RowConfig[] = [
  { resource: "members", label: "Team members", subtitle: "Tap to manage", Icon: MembersIcon },
  { resource: "locations", label: "Locations", subtitle: "Included in plan", Icon: LocationIcon },
  { resource: "items", label: "Items", subtitle: "Included in plan", Icon: ItemIcon },
  { resource: "unit_types", label: "Unit types", subtitle: "Tap to manage", Icon: UnitTypeIcon },
  { resource: "units_of_measure", label: "Units of measure", subtitle: "Tap to manage", Icon: UnitOfMeasureIcon },
];

/** The "Plan usage" section: five resource rows fed by the subscription. */
export function PlanUsageSection({
  subscription,
  onManageMembers,
  onManageUnitTypes,
  onManageUnitsOfMeasure,
}: PlanUsageSectionProps) {
  const colors = useThemeColors();

  const onPressByResource: Partial<Record<CountedResource, () => void>> = {
    members: onManageMembers,
    unit_types: onManageUnitTypes,
    units_of_measure: onManageUnitsOfMeasure,
  };

  return (
    <View className="gap-2">
      <Text variant="overline" tone="muted">
        Plan usage
      </Text>
      <View className="overflow-hidden rounded-brand-card border border-border bg-card">
        {ROWS.map((row, i) => {
          const data = usageRow(subscription, row.resource);
          return (
            <Fragment key={row.resource}>
              {i > 0 ? <View className="mx-4 h-px bg-border" /> : null}
              <PlanUsageRow
                icon={<row.Icon size={20} color={colors.primary} />}
                label={row.label}
                subtitle={row.subtitle}
                used={data.used}
                capLabel={data.capLabel}
                atLimit={data.atLimit}
                onPress={onPressByResource[row.resource]}
              />
            </Fragment>
          );
        })}
      </View>
    </View>
  );
}
```

Note: this imports `type AppIcon` from `@/components/icons` — that type is already exported there (Task 3 leaves it unchanged). Confirm the import resolves during typecheck.

- [ ] **Step 3: Verify**

Run: `npx tsc --noEmit` → no errors. Run: `npm run lint` → clean.

- [ ] **Step 4: Commit**

```bash
git add src/features/organizations/components/PlanUsageRow.tsx src/features/organizations/components/PlanUsageSection.tsx
git commit -m "feat: add plan usage row and section"
```

---

### Task 7: Placeholder destination screens

**Files:**
- Create: `src/app/(protected)/(tab2)/manage-plan.tsx`
- Create: `src/app/(protected)/(tab2)/alerts.tsx`
- Create: `src/app/(protected)/(tab2)/members.tsx`
- Create: `src/app/(protected)/(tab2)/unit-types.tsx`
- Create: `src/app/(protected)/(tab2)/units-of-measure.tsx`

**Interfaces:**
- Produces the five routes `/manage-plan`, `/alerts`, `/members`, `/unit-types`, `/units-of-measure` (relative to the tab2 stack), each a default-exported screen. Titles are set per-screen via `<Stack.Screen>`; the tab2 `Stack` auto-registers sibling routes and applies its navigator-level themed header options, so no `_layout.tsx` change is needed.

- [ ] **Step 1: Create the five placeholders**

Each file follows this shape — substitute the title/copy per the table below.

`src/app/(protected)/(tab2)/manage-plan.tsx`:

```tsx
import { Stack } from "expo-router";
import { View } from "react-native";

import { Text } from "@/components/ui/Text";

export default function ManagePlanScreen() {
  return (
    <>
      <Stack.Screen options={{ title: "Manage plan" }} />
      <View className="flex-1 items-center justify-center bg-background px-6">
        <Text tone="muted" className="text-center">
          Manage plan — coming soon.
        </Text>
      </View>
    </>
  );
}
```

Repeat for the others, changing only the component name, title, and copy:

| File | Component | Title | Copy |
| --- | --- | --- | --- |
| `alerts.tsx` | `AlertsScreen` | `Alerts` | `Alerts — coming soon.` |
| `members.tsx` | `MembersScreen` | `Team members` | `Team members — coming soon.` |
| `unit-types.tsx` | `UnitTypesScreen` | `Unit types` | `Unit types — coming soon.` |
| `units-of-measure.tsx` | `UnitsOfMeasureScreen` | `Units of measure` | `Units of measure — coming soon.` |

- [ ] **Step 2: Verify**

Run: `npx tsc --noEmit` → no errors. Run: `npm run lint` → clean.

- [ ] **Step 3: Commit**

```bash
git add "src/app/(protected)/(tab2)/manage-plan.tsx" "src/app/(protected)/(tab2)/alerts.tsx" "src/app/(protected)/(tab2)/members.tsx" "src/app/(protected)/(tab2)/unit-types.tsx" "src/app/(protected)/(tab2)/units-of-measure.tsx"
git commit -m "feat: add organization tab placeholder screens"
```

---

### Task 8: OrganizationScreen assembly + route wiring

**Files:**
- Create: `src/features/organizations/screens/OrganizationScreen.tsx`
- Modify: `src/app/(protected)/(tab2)/index.tsx`

**Interfaces:**
- Consumes: `useActiveOrganization` (`../hooks`), `useSubscriptionQuery` + `useOrgAlertSummaryQuery` (`../queries`), the three components, `getErrorMessage` (`@/lib/api-error`), `Button`, `Text`, `useRouter` + `Stack` (`expo-router`).
- Produces: `OrganizationScreen` (named export), re-exported as the tab2 index default.

- [ ] **Step 1: Create the screen**

Create `src/features/organizations/screens/OrganizationScreen.tsx`:

```tsx
import { Stack, useRouter } from "expo-router";
import { ActivityIndicator, ScrollView, View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { getErrorMessage } from "@/lib/api-error";

import { AlertsSummaryCard } from "../components/AlertsSummaryCard";
import { CurrentPlanCard } from "../components/CurrentPlanCard";
import { PlanUsageSection } from "../components/PlanUsageSection";
import { useActiveOrganization } from "../hooks";
import { useOrgAlertSummaryQuery, useSubscriptionQuery } from "../queries";

/** The Organization tab dashboard: alerts, current plan, and plan usage. */
export function OrganizationScreen() {
  const router = useRouter();
  const {
    organization,
    orgId,
    isPending: orgPending,
    isError: orgError,
  } = useActiveOrganization();
  const subscriptionQuery = useSubscriptionQuery(orgId);
  const alertsQuery = useOrgAlertSummaryQuery(orgId);

  // Native header title = org name (falls back while loading). Set here so it
  // overrides the layout's static "Organization" title once the org resolves.
  const title = organization?.name ?? "Organization";

  // Screen-level gate on the org + subscription (the always-present content).
  // The alerts card owns its own loading/error inline, so a missing alerts
  // endpoint never blocks the rest of the screen.
  if (orgPending || subscriptionQuery.isPending) {
    return (
      <>
        <Stack.Screen options={{ title }} />
        <View className="flex-1 items-center justify-center bg-background">
          <ActivityIndicator />
        </View>
      </>
    );
  }

  if (orgError || subscriptionQuery.isError || !subscriptionQuery.data) {
    return (
      <>
        <Stack.Screen options={{ title }} />
        <View className="flex-1 items-center justify-center gap-3 bg-background px-6">
          <Text tone="muted" className="text-center">
            {getErrorMessage(subscriptionQuery.error)}
          </Text>
          <Button
            variant="secondary"
            label="Try again"
            onPress={() => {
              subscriptionQuery.refetch();
              alertsQuery.refetch();
            }}
          />
        </View>
      </>
    );
  }

  const subscription = subscriptionQuery.data;

  return (
    <>
      <Stack.Screen options={{ title }} />
      <ScrollView
        className="flex-1 bg-background"
        contentContainerClassName="grow px-6 py-4"
      >
        <View className="w-full max-w-2xl gap-6 self-center">
          <AlertsSummaryCard
            summary={alertsQuery.data}
            isPending={alertsQuery.isPending}
            isError={alertsQuery.isError}
            onPress={() => router.push("/alerts")}
          />
          <CurrentPlanCard
            planName={subscription.plan.name}
            onPress={() => router.push("/manage-plan")}
          />
          <PlanUsageSection
            subscription={subscription}
            onManageMembers={() => router.push("/members")}
            onManageUnitTypes={() => router.push("/unit-types")}
            onManageUnitsOfMeasure={() => router.push("/units-of-measure")}
          />
        </View>
      </ScrollView>
    </>
  );
}
```

- [ ] **Step 2: Re-export from the route**

Replace the contents of `src/app/(protected)/(tab2)/index.tsx` with:

```tsx
export { OrganizationScreen as default } from "@/features/organizations/screens/OrganizationScreen";
```

- [ ] **Step 3: Verify (typecheck + lint)**

Run: `npx tsc --noEmit` → no errors. Run: `npm run lint` → clean. Run: `npm test` → all green.

If `router.push("/alerts")` (and siblings) raise a typed-routes error, it means Expo hasn't regenerated route types yet — run `npx expo customize` is NOT needed; just restart the dev server / TS server so the new route files are picked up. If typed routes are disabled entirely, the string literals typecheck as-is.

- [ ] **Step 4: Verify in the running app**

Use the `run` skill (or `npm run web` / `npm run ios`). Confirm on the Organization tab:
1. Native header shows the org name.
2. Order top-to-bottom: alerts card, current plan card, plan usage.
3. Plan usage shows five rows with `used / cap` (members/locations/items/unit types/units of measure); locations + items have no chevron.
4. The alerts card renders its **error or empty state gracefully** (the summary endpoint may not be deployed yet) without breaking the screen.
5. Tapping the alerts card, plan card, and the three link rows navigates to the matching placeholder screen, each with the correct title, and back works.

- [ ] **Step 5: Commit**

```bash
git add "src/features/organizations/screens/OrganizationScreen.tsx" "src/app/(protected)/(tab2)/index.tsx"
git commit -m "feat: build OrganizationScreen dashboard"
```

---

## Self-Review

**Spec coverage:**
- Alerts summary card → Tasks 1, 4, 8. ✓ (out-of-stock/below-par/expiring/total/locations all consumed; graceful loading/empty/error.)
- Current plan card + manage-plan nav → Tasks 5, 7, 8. ✓
- Plan usage (members/locations/items/unit types/units of measure; links vs display-only; ∞ + at-limit) → Tasks 2, 6, 8. ✓
- Built-in header, title = org name → Task 8. ✓
- Placeholder routes (manage-plan/alerts/members/unit-types/units-of-measure) → Task 7. ✓
- Icon registry additions → Task 3. ✓
- Data layer (`AlertSummary`, `fetchAlertSummary`, `useOrgAlertSummaryQuery`, key) → Task 1. ✓
- Testing → Tasks 1–2 pure-logic tests; components via typecheck/lint/manual (repo has no render-test infra; deviation noted above).
- Deferred (unit-type split, org logo, settings gear) → correctly absent. ✓

**Placeholder scan:** No TBD/TODO. The "placeholder screens" are intentional deliverables, each with concrete copy. The `segmentColor` exotic-type mistake in Task 4 is called out with the correct replacement inline.

**Type consistency:** `AlertSummary` fields match across types/api/tests/card. `usageRow`/`UsageRow` names consistent (Tasks 2, 6). `UsageBarSegment`/`AlertSegment` distinct and used correctly. `AppIcon` imported from the registry. Route strings match the created files (Tasks 7, 8). Component prop names match their call sites in Task 8.
