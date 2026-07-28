/**
 * Alerts are raised and resolved automatically by the system — the client only
 * ever reads them. Shapes mirror `GET /api/organizations/<org_id>/alerts/` (list)
 * and `.../alerts/<id>/` (detail), which return the same object.
 */

/** Why an alert fired. */
export type AlertType = "low_quantity" | "expiring_soon";

/** Lifecycle state. The list defaults to `active`; `resolved` is set by the system. */
export type AlertStatus = "active" | "resolved";

/**
 * Urgency of an alert, set by the engine. `high` = out-of-stock / below-min /
 * any expiring-soon; `low` = below-par (above min, under par). Also accepted as
 * the `severity` list filter.
 */
export type AlertSeverity = "high" | "low";

/**
 * Which low-quantity band a low-quantity alert is in. `null` for expiring-soon
 * alerts. Authoritative — prefer this over deriving the band from on-hand.
 */
export type LowQuantityState = "out_of_stock" | "below_min" | "below_par";

/**
 * A single alert. Foreign keys (`unit`, `item`, `unit_of_measure`) are bare
 * UUIDs kept for deep-linking; the `*_name` / `unit_path` / `unit_of_measure_*`
 * labels are server-resolved so a row renders without extra fetches. Decimal
 * fields (`on_hand_quantity`, `threshold_quantity`) arrive as strings — parse
 * before doing math.
 */
export interface Alert {
  id: string; // UUID
  organization: string; // UUID
  unit: string; // UUID — the inventory unit/location the alert is on
  item: string; // UUID
  unit_of_measure: string | null; // UUID

  // Server-resolved display labels.
  item_name: string;
  /** Leaf unit the alert is on (not the root). */
  unit_name: string;
  /** Full root→leaf trail, e.g. "Main Kitchen › Dry Storage". Always populated. */
  unit_path: string;
  unit_of_measure_name: string | null;
  /** May be "" when the UOM has no abbreviation set. */
  unit_of_measure_abbreviation: string | null;

  alert_type: AlertType;
  /** Engine-assigned urgency; `high` for out-of-stock/below-min/expiring, `low` for below-par. */
  severity: AlertSeverity;
  /**
   * The low-quantity band for a low-quantity alert; `null` for expiring-soon.
   * Authoritative source of the alert's band (drives kind/tone/label).
   */
  low_quantity_state: LowQuantityState | null;
  status: AlertStatus;
  resolved_at: string | null; // ISO 8601
  on_hand_quantity: string; // decimal string, e.g. "3.00" — snapshot at alert time
  /**
   * The par line's min threshold, snapshotted at alert time. `null` when the par
   * line has no min set, for expiring-soon alerts, and on older alerts not yet
   * backfilled — treat `null` as "not available" (don't render it as 0).
   */
  min_quantity: string | null; // decimal string, e.g. "5.00"
  threshold_quantity: string | null; // decimal string — the par level the alert clears at (low-quantity)
  expiration_date: string | null; // "YYYY-MM-DD" — relevant to expiring-soon
  lot_number: string; // may be ""
  created_at: string; // ISO 8601, UTC
  updated_at: string; // ISO 8601, UTC
}
