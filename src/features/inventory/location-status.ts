/**
 * Pure derivation of a location card's summary UI from a unit's roll-up counts.
 * Kept free of React/RN/icon imports so it unit-tests as plain logic; the card
 * maps each badge `kind` to a themed icon and the `tone` to a color.
 */

/** Which status a card badge represents. */
export type LocationBadgeKind =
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
  belowParCount?: number;
  expiringSoonCount?: number;
  itemCount?: number;
}

/**
 * Derive the status badges shown at the bottom of a location card.
 *
 * Returns `[]` when `hasParTemplate` is undefined — i.e. the backend has not yet
 * populated the summary fields — so the card renders without a footer. An empty
 * location (no items) shows a single "No items" badge, which wins over the
 * par-status badges since par health is moot without items. Otherwise a location
 * with no template shows the single "No par template" badge; and a templated one
 * shows below-par and expiring together (below-par first), falling back to a
 * single "At par" badge when nothing is wrong.
 */
export function getLocationStatusBadges(
  input: LocationStatusInput,
): LocationBadge[] {
  if (input.hasParTemplate === undefined) return [];

  if (input.itemCount === 0) {
    return [{ kind: "no-items", label: "No items", tone: "muted" }];
  }

  if (!input.hasParTemplate) {
    return [{ kind: "no-template", label: "No par template", tone: "muted" }];
  }

  const badges: LocationBadge[] = [];
  const belowPar = input.belowParCount ?? 0;
  const expiring = input.expiringSoonCount ?? 0;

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
  if (badges.length === 0) {
    badges.push({ kind: "at-par", label: "At par", tone: "success" });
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
