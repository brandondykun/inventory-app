import type { Alert, AlertStatus, AlertType } from "./types";

/** Human labels for the raw `alert_type` enum (the API sends the stored value). */
export const ALERT_TYPE_LABEL: Record<AlertType, string> = {
  low_quantity: "Low quantity",
  expiring_soon: "Expiring soon",
};

/** Human labels for the raw `status` enum. */
export const ALERT_STATUS_LABEL: Record<AlertStatus, string> = {
  active: "Active",
  resolved: "Resolved",
};

/**
 * The presentational category of an alert — narrower than `alert_type` because
 * low-quantity splits into three bands (mirroring the server's
 * `low_quantity_state`): "out of stock" (nothing on hand), "below min" (under the
 * restock minimum), and "below par" (at/above min, under the par target).
 * Together with "expiring" this drives the row icon, badge tone, and badge label.
 */
export type AlertKind = "out-of-stock" | "below-min" | "below-par" | "expiring";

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

/** "2026-08-02" -> "Aug 2, 2026". The year-qualified form for the detail screen. */
export function formatLongDate(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

/**
 * An ISO 8601 timestamp -> "Jul 20, 2026, 2:31 PM". Formatted in UTC (matching
 * the other formatters here) so it's deterministic; used for `created_at` /
 * `resolved_at` on the detail screen.
 */
export function formatDateTime(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
  });
}

/** True only for a low-quantity alert whose snapshot on-hand is exactly 0. */
export function isOutOfStock(alert: Alert): boolean {
  return (
    alert.alert_type === "low_quantity" && Number(alert.on_hand_quantity) === 0
  );
}

/**
 * The presentational category for an alert. Low-quantity bands come straight from
 * the server's `low_quantity_state`; if that's ever absent on a low-quantity
 * alert we fall back to the on-hand heuristic (0 → out-of-stock, else below-par).
 */
export function alertKind(alert: Alert): AlertKind {
  if (alert.alert_type === "expiring_soon") return "expiring";
  switch (alert.low_quantity_state) {
    case "out_of_stock":
      return "out-of-stock";
    case "below_min":
      return "below-min";
    case "below_par":
      return "below-par";
    default:
      return isOutOfStock(alert) ? "out-of-stock" : "below-par";
  }
}

const KIND_LABEL: Record<AlertKind, string> = {
  "out-of-stock": "Out of stock",
  "below-min": "Below min",
  "below-par": "Below par",
  expiring: "Expiring",
};

const KIND_TONE: Record<AlertKind, AlertTone> = {
  "out-of-stock": "danger",
  "below-min": "danger",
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
