import { apiClient } from "@/api/client";
import type { Paginated } from "@/features/organizations/types";

import type {
  CreateInventoryUnitRequest,
  CreateUnitTypeRequest,
  InventoryUnit,
  UnitLevel,
  UnitOverview,
  UnitType,
} from "./types";

/** Units are paged; the list screen loads more as you scroll. */
export const UNITS_PAGE_SIZE = 25;

/** One page of an organization's inventory units ("locations"), by page number. */
export async function fetchInventoryUnits(
  orgId: string,
  page: number,
): Promise<Paginated<InventoryUnit>> {
  const { data } = await apiClient.get<Paginated<InventoryUnit>>(
    `/api/organizations/${orgId}/units/`,
    { params: { page, page_size: UNITS_PAGE_SIZE } },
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
