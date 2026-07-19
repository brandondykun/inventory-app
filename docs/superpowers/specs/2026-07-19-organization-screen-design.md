# OrganizationScreen — design

Date: 2026-07-19
Status: Approved, ready for implementation planning
Feature area: `src/features/organizations`, tab `(protected)/(tab2)`

## Goal

Build the **OrganizationScreen** — the landing screen of the Organization tab
(`(protected)/(tab2)/index.tsx`, currently a placeholder). It's an at-a-glance
dashboard for the active organization that:

- surfaces a summary of inventory **alerts** for the org,
- shows the **current plan**, linking to plan management,
- shows **plan usage** — resource counts against their plan caps — with the
  member / unit-type / unit-of-measure rows linking to management screens.

Secondary destinations are **placeholder screens** for now (basic centered
text), existing only to pin down navigation.

## Data sources

Three queries drive the screen. Two already exist; one is new and depends on a
backend endpoint that has been briefed to the api repo.

| Data | Hook | Status |
| --- | --- | --- |
| Active org (name) | `useActiveOrganization()` (`organizations/hooks.ts`) | exists |
| Plan name, `limits`, `usage` | `useSubscriptionQuery(orgId)` (`organizations/queries.ts`) | exists |
| Alerts summary | `useOrgAlertSummaryQuery(orgId)` | **new** (this spec) |

`useSubscriptionQuery` returns the `Subscription` (`organizations/types.ts`):
`plan: { tier, name }`, `limits` and `usage` keyed by resource. The five counted
resources (`locations`, `items`, `members`, `units_of_measure`, `unit_types`)
each have both a `usage` count and a `limits` cap (a `null` limit = unlimited).

### New backend dependency — alerts summary (briefed, in progress)

`GET /api/organizations/<uuid:org_id>/alerts/summary/` → returns:

```json
{
  "out_of_stock_count": 5,
  "below_par_count": 8,
  "expiring_soon_count": 4,
  "total_count": 17,
  "locations_affected_count": 4
}
```

- `out_of_stock_count`: items whose stock is exactly 0 (a new concept; carved
  out of the below-par population so the three quantity/expiry counts are
  additive to `total_count`).
- `below_par_count`: active `low_quantity` alerts with stock > 0.
- `expiring_soon_count`: active `expiring_soon` alerts (independent axis).
- `total_count`: sum of the three.
- `locations_affected_count`: distinct top-level locations with ≥1 alert in
  their subtree.

Until this ships, the alerts card renders a graceful loading/empty state; the
card is built fully against this contract so it lights up with no rework.

## Screen structure

`ScrollView` dashboard following the `ProfileScreen` pattern
(`src/features/profile/screens/ProfileScreen.tsx`):

```tsx
<ScrollView className="flex-1 bg-background" contentContainerClassName="grow px-6 py-4">
  <View className="w-full max-w-2xl gap-6 self-center">  {/* web-bounded, centered */}
    …sections…
  </View>
</ScrollView>
```

New file `src/features/organizations/screens/OrganizationScreen.tsx`, re-exported
by the thin route file `(protected)/(tab2)/index.tsx`.

Standard states per the codebase convention (`LocationDetailScreen`,
`ItemDetailScreen`): centered `ActivityIndicator` while pending; a muted
`Text` with `getErrorMessage(error)` + a "Try again" secondary `Button` on error;
then content. The subscription query gates the plan card and usage rows; the
alert-summary query gates only the alerts card (its loading/error is scoped to
that card, so the rest of the screen renders while it resolves or if it fails).

### Header — built-in native header

No custom header, avatar, or settings gear. The screen uses the native Stack
header. Its **title is set to the org name** (fallback `"Organization"` while the
org is loading) via `Stack.Screen options` / `navigation.setOptions`, so the org
is identified without any custom UI. Header colors continue to come from the
navigator-level `screenOptions` in `(tab2)/_layout.tsx` (avoids the light-header
flash).

### Section order (top to bottom)

1. Alerts summary card
2. Current Plan card
3. Plan usage section

### 1. Alerts summary card

Pressable card → **Alerts** placeholder screen. Contents:

- Leading danger-tinted tile with an alert-triangle icon.
- Headline `{total_count} alerts need attention`.
- Subline `Across {locations_affected_count} locations`.
- A segmented proportion bar (`UsageBar`) split by the three counts.
- Breakdown chips: **{out_of_stock_count} Out of stock** (danger) ·
  **{below_par_count} Below par** (warning) ·
  **{expiring_soon_count} Expiring** (amber/warning).

Loading state: skeleton/spinner in place of the numbers. Empty state
(`total_count === 0`): a calm "No alerts need attention" message, no bar.

### 2. Current Plan card

Highlighted `Callout`-style card (primary border + `primary-soft` fill),
pressable → **Manage plan** placeholder screen. Contents: plan icon, a
`"CURRENT PLAN"` overline, the plan **name** from `subscription.plan.name`, and a
"Manage plan ›" affordance.

### 3. Plan usage section

`"PLAN USAGE"` overline, then a card of rows (grouped with hairline dividers, the
`SettingsGroup`/`SettingsRow` idiom from `src/features/profile/components/`).

Each row: leading icon tile, label + subtitle, and a `used / cap` display on the
right — cap shown muted, rendered as `∞` when the limit is `null` (unlimited).
Rows that are at/over cap get a subtle emphasis, driven by the existing
`isAtLimit` entitlement helper (`organizations/entitlements.ts`).

| Row | Resource key | Tappable | Destination |
| --- | --- | --- | --- |
| Team members | `members` | yes | Members screen |
| Locations | `locations` | no (display-only) | — |
| Items | `items` | no (display-only) | — |
| Unit types | `unit_types` | yes | Unit types screen |
| Units of measure | `units_of_measure` | yes | Units of measure screen |

All five values come straight from `subscription.usage[key]` /
`subscription.limits[key]`.

## Navigation & placeholder screens

File-based routes added under `(protected)/(tab2)/` and registered as
`<Stack.Screen>` in `(tab2)/_layout.tsx`. Navigation is imperative
(`router.push`) from the pressable cards/rows; pathnames are relative to the
tab's stack root. Each screen is a basic centered-text placeholder for now:

- `manage-plan`
- `alerts`
- `members`
- `unit-types`
- `units-of-measure`

## New components

In `src/features/organizations/components/`:

- `CurrentPlanCard` — the plan callout.
- `AlertsSummaryCard` — the alerts card, incl. its loading/empty states.
- `UsageBar` — the small segmented proportion bar (also a good fit for the
  alerts breakdown).
- `PlanUsageRow` — icon tile + label/subtitle + `used / cap` + optional chevron.
  Built on / alongside the existing `SettingsRow` idiom.

## Icon registry additions

Per the **nomenclature** skill, add semantic entries to
`src/components/icons.ts` rather than importing lucide ad hoc:

- `MembersIcon` — `Users`
- `PlanIcon` — plan/billing glyph (e.g. `Award` / `BadgeCheck`)
- `UnitTypeIcon` — `Shapes` (matches existing unit-type UI in
  `CreateUnitTypeSheet`)
- `UnitOfMeasureIcon` — `Ruler`

(`LocationIcon` and `ItemIcon` already exist and are reused.)

## Data layer (frontend)

- `organizations/types.ts`: add an `AlertSummary` interface matching the
  endpoint contract above.
- `organizations/api.ts`: add `fetchAlertSummary(orgId)`.
- `organizations/queries.ts`: add `useOrgAlertSummaryQuery(orgId)` (gated on
  `enabled: !!orgId`, like `useSubscriptionQuery`) and an `alertSummary(orgId)`
  entry in `organizationKeys`.

The alert-summary query lives in the `organizations` feature (a dashboard
concern) rather than `inventory`, keeping the screen's data cohesive.

## Testing

- Component tests for the pure pieces: `PlanUsageRow` formatting (normal,
  unlimited `∞`, at-limit emphasis), `UsageBar` proportions, `AlertsSummaryCard`
  loading / empty / populated states.
- A screen-level render test covering pending / error / loaded, with the three
  queries mocked.

## Out of scope / deferred

- **Splitting unit types by level** (separate `titles` vs `sub_unit_types` caps)
  — considered and deferred; unit types stay a single combined resource for now.
  Would require a backend change to split the `max_unit_types` cap and expose
  per-level usage.
- **Org logo/avatar** — no backend field exists; the built-in header carries no
  avatar, so nothing is needed here.
- **Settings gear / org settings screen** — dropped from this screen.
- Real content for the five placeholder destinations — each is a follow-up.

## Dependencies

- Backend: `GET /organizations/<org_id>/alerts/summary/` (briefed, in progress).
  Frontend alerts card ships behind a loading/empty state until it lands.
