import { apiClient } from "@/api/client";
import type { Paginated } from "@/features/organizations/types";

import type { InventoryUnit, UnitType } from "./types";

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
 * All of an organization's unit types, used to label each unit's category.
 * Types are few per org, so a single large page is fetched rather than paged.
 */
export async function fetchUnitTypes(
  orgId: string,
): Promise<Paginated<UnitType>> {
  const { data } = await apiClient.get<Paginated<UnitType>>(
    `/api/organizations/${orgId}/unit-types/`,
    { params: { page_size: 100 } },
  );
  return data;
}
