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
 * Payload for creating a unit type. `name` is required and must be unique within
 * the organization; `description` is optional.
 */
export interface CreateUnitTypeRequest {
  name: string;
  description?: string;
  level: UnitLevel; // required by the API; set from the flow's context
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
  below_par: boolean;
  children: OverviewItem[];
}

/** A direct child unit summarized for a link card. Counts are direct-only; the
 *  below-par count spans the child's whole subtree. */
export interface SubUnitSummary {
  id: string;
  name: string;
  unit_type: UnitTypeRef | null;
  direct_item_count: number;
  direct_subunit_count: number;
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
  created_at: string;
  updated_at: string;
}

/** Payload for creating a catalog item (writable fields used by this flow). */
export interface CreateItemRequest {
  name: string;
  tracks_expiration: boolean;
  default_unit_of_measure?: string; // omitted when none chosen
}

/** Payload for creating a unit of measure. */
export interface CreateUnitOfMeasureRequest {
  name: string;
  abbreviation?: string;
}

/** Payload for adding stock. `adjustment_type` is always "add" from this screen. */
export interface CreateStockAdjustmentRequest {
  item: string;
  adjustment_type: "add";
  quantity: string; // decimal string
  unit_of_measure: string;
  expiration_date?: string; // ISO date; omitted unless the item tracks expiration
}
