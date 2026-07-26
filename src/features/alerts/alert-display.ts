import type { Alert } from "./types";

/**
 * The presentational category of an alert — narrower than `alert_type` because
 * low-quantity splits by live-at-snapshot on-hand: exactly 0 reads as
 * "out of stock", any positive amount under par reads as "below par". Drives the
 * row icon, badge tone, and badge label.
 */
export type AlertKind = "out-of-stock" | "below-par" | "expiring";

/** Badge tone families that map onto `StatusBadge`'s `danger`/`warning`. */
export type AlertTone = "danger" | "warning";

export interface AlertPresentation {
  kind: AlertKind;
  tone: AlertTone;
  /** Badge label, e.g. "Out of stock". */
  badgeLabel: string;
  /** Secondary line, e.g. "On hand 3 / par 5 lb" or "Expires Aug 2 · Lot A17". */
  detail: string;
}

/** Format a decimal string for display, dropping trailing zeros ("3.00" -> "3"). */
export function formatQty(value: string): string {
  const n = Number(value);
  return Number.isFinite(n) ? String(n) : value;
}

/** A non-empty UOM abbreviation, or null. The API may send "" or null. */
export function uomSuffix(alert: Alert): string | null {
  const abbr = alert.unit_of_measure_abbreviation;
  return abbr ? abbr : null;
}

/** "2026-08-02" (or an ISO datetime) -> "Aug 2". Parsed as UTC to avoid TZ drift. */
export function formatShortDate(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

/** True only for a low-quantity alert whose snapshot on-hand is exactly 0. */
export function isOutOfStock(alert: Alert): boolean {
  return (
    alert.alert_type === "low_quantity" && Number(alert.on_hand_quantity) === 0
  );
}

/** The presentational category for an alert. */
export function alertKind(alert: Alert): AlertKind {
  if (alert.alert_type === "expiring_soon") return "expiring";
  return isOutOfStock(alert) ? "out-of-stock" : "below-par";
}

const KIND_LABEL: Record<AlertKind, string> = {
  "out-of-stock": "Out of stock",
  "below-par": "Below par",
  expiring: "Expiring",
};

const KIND_TONE: Record<AlertKind, AlertTone> = {
  "out-of-stock": "danger",
  "below-par": "warning",
  expiring: "warning",
};

/**
 * The secondary detail line. Low-quantity shows the snapshot on-hand against the
 * breached par threshold (UOM appended once); expiring shows the date and, when
 * present, the lot number.
 */
export function alertDetail(alert: Alert): string {
  const suffix = uomSuffix(alert);
  const unit = suffix ? ` ${suffix}` : "";

  if (alert.alert_type === "expiring_soon") {
    const when = alert.expiration_date
      ? `Expires ${formatShortDate(alert.expiration_date)}`
      : "Expiring soon";
    const lot = alert.lot_number ? ` · Lot ${alert.lot_number}` : "";
    return `${when}${lot}`;
  }

  const onHand = `On hand ${formatQty(alert.on_hand_quantity)}`;
  if (alert.threshold_quantity == null) return `${onHand}${unit}`;
  return `${onHand} / par ${formatQty(alert.threshold_quantity)}${unit}`;
}

/** Everything the row needs to render an alert's status at a glance. */
export function alertPresentation(alert: Alert): AlertPresentation {
  const kind = alertKind(alert);
  return {
    kind,
    tone: KIND_TONE[kind],
    badgeLabel: KIND_LABEL[kind],
    detail: alertDetail(alert),
  };
}
