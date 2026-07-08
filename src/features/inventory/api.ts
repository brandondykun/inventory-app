import { apiClient } from "@/api/client";
import type { Paginated } from "@/features/organizations/types";

import type {
  CreateInventoryUnitRequest,
  CreateItemRequest,
  CreateStockAdjustmentRequest,
  CreateUnitOfMeasureRequest,
  CreateUnitTypeRequest,
  InventoryUnit,
  Item,
  StockAdjustment,
  UnitLevel,
  UnitOfMeasure,
  UnitOverview,
  UnitType,
} from "./types";

/** Units are paged; the list screen loads more as you scroll. */
export const UNITS_PAGE_SIZE = 25;

/**
 * One page of an organization's top-level inventory units ("locations"), by
 * page number. `parent__isnull=true` scopes the list to roots — sub-units live
 * under their parent and are seen via that location's detail screen, not this
 * flat landing list.
 */
export async function fetchInventoryUnits(
  orgId: string,
  page: number,
): Promise<Paginated<InventoryUnit>> {
  const { data } = await apiClient.get<Paginated<InventoryUnit>>(
    `/api/organizations/${orgId}/units/`,
    {
      params: {
        page,
        page_size: UNITS_PAGE_SIZE,
        parent__isnull: true,
      },
    },
  );
  return data;
}

/**
 * Create an inventory unit ("location") in an organization. POSTs to the same
 * collection the list reads from (the `InventoryUnitListCreateView`), returning
 * the created unit.
 */
export async function createInventoryUnit(
  orgId: string,
  payload: CreateInventoryUnitRequest,
): Promise<InventoryUnit> {
  const { data } = await apiClient.post<InventoryUnit>(
    `/api/organizations/${orgId}/units/`,
    payload,
  );
  return data;
}

/**
 * All of an organization's unit types, used to label each unit's category.
 * Types are few per org, so a single large page is fetched rather than paged.
 */
export async function fetchUnitTypes(
  orgId: string,
  level?: UnitLevel,
): Promise<Paginated<UnitType>> {
  const { data } = await apiClient.get<Paginated<UnitType>>(
    `/api/organizations/${orgId}/unit-types/`,
    { params: { page_size: 100, ...(level ? { level } : {}) } },
  );
  return data;
}

/**
 * Create a unit type in an organization (POSTs to the `UnitTypeListCreateView`).
 * The name must be unique within the org; a duplicate returns a 400.
 */
export async function createUnitType(
  orgId: string,
  payload: CreateUnitTypeRequest,
): Promise<UnitType> {
  const { data } = await apiClient.post<UnitType>(
    `/api/organizations/${orgId}/unit-types/`,
    payload,
  );
  return data;
}

/**
 * Aggregated overview of one unit for the location-detail screen: basics,
 * subtree roll-ups, direct child summaries, and direct items nested by parent.
 */
export async function fetchUnitOverview(
  orgId: string,
  unitId: string,
): Promise<UnitOverview> {
  const { data } = await apiClient.get<UnitOverview>(
    `/api/organizations/${orgId}/units/${unitId}/overview/`,
  );
  return data;
}

/** Page size for the searchable, infinite item picker. */
export const ITEMS_PAGE_SIZE = 25;

/** One page of an organization's catalog items, optionally filtered by a
 *  server-side `search` (case-insensitive name/sku match). */
export async function fetchItems(
  orgId: string,
  page: number,
  search: string,
): Promise<Paginated<Item>> {
  const { data } = await apiClient.get<Paginated<Item>>(
    `/api/organizations/${orgId}/items/`,
    {
      params: {
        page,
        page_size: ITEMS_PAGE_SIZE,
        ...(search ? { search } : {}),
      },
    },
  );
  return data;
}

/** Create a catalog item (POSTs to `ItemListCreateView`). */
export async function createItem(
  orgId: string,
  payload: CreateItemRequest,
): Promise<Item> {
  const { data } = await apiClient.post<Item>(
    `/api/organizations/${orgId}/items/`,
    payload,
  );
  return data;
}

/** An organization's units of measure (few per org — a single large page). */
export async function fetchUnitsOfMeasure(
  orgId: string,
): Promise<Paginated<UnitOfMeasure>> {
  const { data } = await apiClient.get<Paginated<UnitOfMeasure>>(
    `/api/organizations/${orgId}/units-of-measure/`,
    { params: { page_size: 100 } },
  );
  return data;
}

/** Create a unit of measure. */
export async function createUnitOfMeasure(
  orgId: string,
  payload: CreateUnitOfMeasureRequest,
): Promise<UnitOfMeasure> {
  const { data } = await apiClient.post<UnitOfMeasure>(
    `/api/organizations/${orgId}/units-of-measure/`,
    payload,
  );
  return data;
}

/** Add stock to a unit. Applies atomically server-side (upserts the StockLot). */
export async function createStockAdjustment(
  orgId: string,
  unitId: string,
  payload: CreateStockAdjustmentRequest,
): Promise<StockAdjustment> {
  const { data } = await apiClient.post<StockAdjustment>(
    `/api/organizations/${orgId}/units/${unitId}/adjustments/`,
    payload,
  );
  return data;
}
