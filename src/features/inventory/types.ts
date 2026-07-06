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
}

/**
 * Payload for creating a unit type. `name` is required and must be unique within
 * the organization; `description` is optional.
 */
export interface CreateUnitTypeRequest {
  name: string;
  description?: string;
}
