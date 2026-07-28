/** The two levels a unit type can occupy: top-level units vs. nested sub-units. */
export type UnitLevel = "top" | "sub";

/**
 * A category of location — "Vehicle", "Room", "Storage cage", … — seeded per
 * organization and freely editable. On the wire an `InventoryUnit` references
 * its type by UUID only, so the list of `UnitType`s is fetched separately to
 * resolve a human-readable label.
 */
export interface UnitType {
  id: string; // UUID
  name: string;
  description: string;
  level: UnitLevel; // whether this type is for top-level units or sub-units
}

/**
 * An inventory unit — what the product calls a "location": a room, vehicle,
 * shelf, or site within an organization where items actually live. Units nest
 * into a tree via `parent`. FKs (`unit_type`, `parent`, `par_template`) are
 * serialized as UUIDs, not nested objects.
 */
export interface InventoryUnit {
  id: string; // UUID
  name: string;
  description: string;
  unit_type: string | null; // UnitType UUID
  parent: string | null; // parent InventoryUnit UUID
  par_template: string | null; // ParTemplate UUID
  created_at: string; // ISO 8601
  updated_at: string; // ISO 8601
  // Roll-up summary fields for the list card, spanning the unit's subtree.
  // Optional: the units list serializes them only once the backend deploys the
  // change, so the card degrades gracefully (no counts/badges) without them.
  item_count?: number; // total items in the subtree (== overview subtree_item_count)
  below_min_count?: number; // distinct items with on-hand < min (urgent tier)
  below_par_count?: number; // distinct items with min <= on-hand < par (softer tier)
  expiring_soon_count?: number; // distinct items with a lot expiring soon
  has_par_template?: boolean; // whether the top-level unit owns a par template
}

/**
 * Payload for creating an inventory unit. `unit_type` (a `UnitType` UUID) is
 * required by the product even though the model allows null; `description` is
 * omitted when blank rather than sent empty.
 */
export interface CreateInventoryUnitRequest {
  name: string;
  unit_type: string;
  description?: string;
  parent?: string; // set when creating a subdivision (nests the new unit)
}

/**
 * Payload for editing an inventory unit (PATCH). Unlike the create request,
 * every field is required here and always sent: a cleared description has to
 * travel as `""` to actually clear it server-side — omitting it would leave the
 * old text in place.
 */
export interface UpdateInventoryUnitRequest {
  name: string;
  unit_type: string;
  description: string;
}

/**
 * Payload for creating a unit type. `name` is required and must be unique within
 * the organization; `description` is optional.
 */
export interface CreateUnitTypeRequest {
  name: string;
  description?: string;
  level: UnitLevel; // required by the API; set from the flow's context
}

/**
 * Partial payload for editing a unit type (PATCH — only changed fields are sent).
 * `description` may be "" to clear it. `level` is intentionally omitted: changing
 * a type's level is not part of this flow (and the API rejects it once the type is
 * assigned to units).
 */
export interface UpdateUnitTypeRequest {
  name?: string;
  description?: string;
}

/** A unit-type reference expanded to id + name (overview payloads). */
export interface UnitTypeRef {
  id: string;
  name: string;
}

/** A unit-of-measure reference expanded for display. */
export interface UomRef {
  id: string;
  abbreviation: string;
  name: string;
}

/**
 * One item held directly in a unit, as returned by the overview endpoint.
 * Quantities are decimal strings (DRF). `children` nests sub-items (Item.parent);
 * a non-empty `children` marks a container/kit row. `par` is null when the item
 * has stock but no par line here.
 */
export interface OverviewItem {
  id: string;
  name: string;
  sku: string;
  description: string;
  tracks_expiration: boolean;
  on_hand: string;
  par: string | null;
  min: string | null;
  unit_of_measure: UomRef | null;
  nearest_expiration: string | null; // ISO date
  last_counted_at: string | null; // ISO date of the latest completed count here; null if never counted
  // Exclusive tiers from the subtree on-hand sum: below_min (on-hand < min,
  // urgent) OR below_par (min <= on-hand < par). Both false = at/above par.
  below_min: boolean;
  below_par: boolean;
  children: OverviewItem[];
}

/** A direct child unit summarized for a link card. Counts are direct-only; the
 *  below-min/below-par tier counts span the child's whole subtree. */
export interface SubUnitSummary {
  id: string;
  name: string;
  unit_type: UnitTypeRef | null;
  direct_item_count: number;
  direct_subunit_count: number;
  below_min_count: number;
  below_par_count: number;
}

/** Aggregated payload for the location-detail screen. Header counts
 *  (`subtree_*`) span this unit's whole subtree; `items`/`children` are direct. */
export interface UnitOverview {
  id: string;
  name: string;
  description: string;
  unit_type: UnitTypeRef | null;
  parent: string | null;
  subtree_item_count: number;
  subtree_below_min_count: number;
  subtree_below_par_count: number;
  children: SubUnitSummary[];
  items: OverviewItem[];
}

/** A unit of measure — how an item's quantity is counted (each, box, bag…). */
export interface UnitOfMeasure {
  id: string; // UUID
  name: string;
  abbreviation: string;
}

/** A catalog item ("the what"). FKs are serialized as UUIDs, not nested. */
export interface Item {
  id: string; // UUID
  name: string;
  description: string;
  sku: string;
  default_unit_of_measure: string | null; // UnitOfMeasure UUID
  tracks_expiration: boolean;
  tracks_serial: boolean;
  expiration_warning_days: number | null;
  parent: string | null; // parent Item UUID (kit/container)
  created_at: string;
  updated_at: string;
}

/** A stock-adjustment ledger entry as returned by the API. */
export interface StockAdjustment {
  id: string;
  item: string;
  unit_of_measure: string;
  adjustment_type: "add" | "remove";
  quantity: string; // DRF decimal string
  expiration_date: string | null; // ISO date
  lot_number: string;
  reason: string;
  created_by: string | null;
  // Read-only author expansion. Optional: the API serializes it only once the
  // backend deploys the change (see the item-details backend brief), so the
  // activity feed degrades to no author name without it.
  created_by_detail?: { id: string; name: string } | null;
  created_at: string;
  updated_at: string;
}

/** Payload for creating a catalog item (writable fields used by this flow). */
export interface CreateItemRequest {
  name: string;
  tracks_expiration: boolean;
  default_unit_of_measure?: string; // omitted when none chosen
}

/**
 * Partial payload for editing a catalog item (PATCH — only changed fields are
 * sent). Blank optionals are sent as their cleared wire form: `null` for the
 * default unit and for `expiration_warning_days` (null = fall back to the org
 * default). `sku`/`description` may be "".
 */
export interface UpdateItemRequest {
  name?: string;
  sku?: string;
  description?: string;
  default_unit_of_measure?: string | null;
  tracks_expiration?: boolean;
  expiration_warning_days?: number | null;
}

/** Payload for creating a unit of measure. */
export interface CreateUnitOfMeasureRequest {
  name: string;
  abbreviation?: string;
}

/** Partial payload for editing a unit of measure (PATCH — only changed fields). */
export interface UpdateUnitOfMeasureRequest {
  name?: string;
  abbreviation?: string;
}

/**
 * A stock lot: a distinct batch of one item in one unit, keyed by
 * `(expiration_date, lot_number)`. On-hand for an item is the sum across its
 * lots. Quantities are DRF decimal strings; FKs are UUIDs.
 */
export interface StockLot {
  id: string;
  item: string; // Item UUID
  quantity: string; // DRF decimal string
  unit_of_measure: string; // UnitOfMeasure UUID
  expiration_date: string | null; // ISO date
  lot_number: string;
  created_at: string;
  updated_at: string;
}

/**
 * Payload for a stock adjustment. `add` increases on-hand, `remove` decreases it.
 * `unit_of_measure` is optional — the server falls back to the item's
 * `default_unit_of_measure`. `expiration_date`/`lot_number` target a specific lot
 * (required to add to an expiration-tracked item, and to identify the lot a
 * remove draws from).
 */
export interface CreateStockAdjustmentRequest {
  item: string;
  adjustment_type: "add" | "remove";
  quantity: string; // decimal string
  unit_of_measure?: string; // omit to use the item's default unit of measure
  expiration_date?: string; // ISO date
  lot_number?: string;
}

/**
 * A catalog item expanded onto a par-template line (`item_detail`). Only the
 * fields the manager renders — the line still references the item by UUID via
 * `item` for writes.
 */
export interface ParLineItemRef {
  id: string;
  name: string;
  sku: string;
}

/**
 * One line of a par template: an item with its target (`par_quantity`) and
 * restock-threshold (`min_quantity`) quantities, scoped to a unit within the
 * template's subtree. Writable FKs (`item`, `unit_of_measure`, `scope_unit`) are
 * UUIDs; the API also expands `item`/`unit_of_measure` into `*_detail` objects
 * (read-only) so the list can show names without a second lookup. Quantities are
 * DRF decimal strings; `min_quantity` is null when no threshold is set.
 */
export interface ParTemplateLine {
  id: string; // line UUID — used to PATCH/DELETE this line
  item: string; // Item UUID
  item_detail: ParLineItemRef;
  par_quantity: string; // decimal string
  min_quantity: string | null; // decimal string, or null
  unit_of_measure: string; // UnitOfMeasure UUID
  unit_of_measure_detail: UomRef;
  scope_unit: string; // InventoryUnit UUID this line is scoped to
  created_at: string;
  updated_at: string;
}

/**
 * A par template — the ideal stocked list for one top-level unit. One per unit
 * (the API enforces a single template per top-level unit). `unit` is a UUID.
 */
export interface ParTemplate {
  id: string; // UUID
  unit: string; // InventoryUnit UUID
  name: string;
  description: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

/**
 * A par template plus its line items, as returned by the unit-scoped nested
 * endpoint. Note the `lines` may include lines scoped to sibling/child units of
 * the root; a screen filters to the lines whose `scope_unit` is the unit it
 * represents.
 */
export interface ParTemplateDetail extends ParTemplate {
  lines: ParTemplateLine[];
}

/**
 * Payload for adding a line via the unit-scoped endpoint. `scope_unit` is NOT
 * included — the endpoint derives it from the unit in the URL and auto-creates
 * the top-level root's template if needed. `min_quantity` is null when no
 * restock threshold is set.
 */
export interface CreateParLineRequest {
  item: string;
  par_quantity: string; // decimal string
  min_quantity?: string | null;
  unit_of_measure: string;
}

/** Partial payload for editing a line's quantities (batched Save). */
export interface UpdateParLineRequest {
  par_quantity?: string;
  min_quantity?: string | null;
}
