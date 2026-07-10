/**
 * Pure derivation of a location card's summary UI from a unit's roll-up counts.
 * Kept free of React/RN/icon imports so it unit-tests as plain logic; the card
 * maps each badge `kind` to a themed icon and the `tone` to a color.
 */

/** Which status a card badge represents. */
export type LocationBadgeKind =
  | "below-min"
  | "below-par"
  | "expiring"
  | "at-par"
  | "no-template"
  | "no-items";

/** Semantic color family for a badge — resolved to theme tokens by the card. */
export type LocationBadgeTone = "warning" | "danger" | "success" | "muted";

/** One badge to render in a location card's status footer. */
export interface LocationBadge {
  kind: LocationBadgeKind;
  label: string;
  tone: LocationBadgeTone;
}

/** The roll-up summary fields the units list exposes (all optional so the card
 *  degrades gracefully before the backend serves them). */
export interface LocationStatusInput {
  hasParTemplate?: boolean;
  /** Distinct items with on-hand below their restock minimum (urgent tier). */
  belowMinCount?: number;
  /** Distinct items at/above min but below the par target (softer tier). */
  belowParCount?: number;
  expiringSoonCount?: number;
  itemCount?: number;
}

/**
 * Derive the status badges shown at the bottom of a location card.
 *
 * Returns `[]` when `hasParTemplate` is undefined — i.e. the backend has not yet
 * populated the summary fields — so the card renders without a footer. The
 * "setup" states accumulate: an empty location shows "No items", and a
 * template-less one shows "No par template" (a location missing both shows both).
 * Par-health is only assessed for a stocked, templated location. Its badges are
 * severity tiers that show together in order — below-min (on-hand under the
 * restock minimum), then below-par (under the par target but at/above min), then
 * expiring — falling back to a single "At par" badge when nothing is wrong.
 */
export function getLocationStatusBadges(
  input: LocationStatusInput,
): LocationBadge[] {
  if (input.hasParTemplate === undefined) return [];

  const badges: LocationBadge[] = [];
  const isEmpty = input.itemCount === 0;

  if (isEmpty) {
    badges.push({ kind: "no-items", label: "No items", tone: "muted" });
  }
  if (!input.hasParTemplate) {
    badges.push({ kind: "no-template", label: "No par template", tone: "muted" });
  }

  // Par health is meaningful only once a location is both stocked and templated.
  if (input.hasParTemplate && !isEmpty) {
    const belowMin = input.belowMinCount ?? 0;
    const belowPar = input.belowParCount ?? 0;
    const expiring = input.expiringSoonCount ?? 0;

    if (belowMin > 0) {
      badges.push({
        kind: "below-min",
        label: `${belowMin} below min`,
        tone: "danger",
      });
    }
    if (belowPar > 0) {
      badges.push({
        kind: "below-par",
        label: `${belowPar} below par`,
        tone: "warning",
      });
    }
    if (expiring > 0) {
      badges.push({
        kind: "expiring",
        label: `${expiring} expiring`,
        tone: "danger",
      });
    }
    if (belowMin === 0 && belowPar === 0 && expiring === 0) {
      badges.push({ kind: "at-par", label: "At par", tone: "success" });
    }
  }
  return badges;
}

/**
 * Build a location card's subtitle from its unit-type label and item count,
 * e.g. `"ALS Ambulance · 48 items"`. Falls back to `"Location"` when the type is
 * unknown and omits the count segment when it is absent (pre-deploy).
 */
export function getLocationSubtitle(
  typeName: string | undefined,
  itemCount: number | undefined,
): string {
  const type = typeName ?? "Location";
  if (itemCount === undefined) return type;
  const unit = itemCount === 1 ? "item" : "items";
  return `${type} · ${itemCount} ${unit}`;
}
