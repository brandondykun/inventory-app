import { useInfiniteQuery, useQuery } from "@tanstack/react-query";

import { fetchInventoryUnits, fetchUnitOverview, fetchUnitTypes } from "./api";
import type { UnitLevel } from "./types";

/** Feature-namespaced query keys — reads and invalidations share these. */
export const inventoryKeys = {
  all: ["inventory"] as const,
  units: (orgId: string) => [...inventoryKeys.all, "units", orgId] as const,
  unitTypes: (orgId: string, level?: UnitLevel) =>
    [...inventoryKeys.all, "unit-types", orgId, level ?? "all"] as const,
  overview: (orgId: string, unitId: string) =>
    [...inventoryKeys.all, "overview", orgId, unitId] as const,
};

/**
 * An organization's inventory units ("locations"), paged for infinite scroll.
 * `getNextPageParam` advances the page number while the DRF envelope reports a
 * `next` URL, and stops (returns undefined) on the last page. Stays idle until
 * an org id is known (it comes from the orgs query the protected area loads
 * first). Flatten `data.pages` with `.flatMap((p) => p.results)` to render.
 */
export function useInventoryUnitsQuery(orgId: string | undefined) {
  return useInfiniteQuery({
    queryKey: inventoryKeys.units(orgId ?? ""),
    queryFn: ({ pageParam }) => fetchInventoryUnits(orgId as string, pageParam),
    initialPageParam: 1,
    getNextPageParam: (lastPage, _allPages, lastPageParam) =>
      lastPage.next ? lastPageParam + 1 : undefined,
    enabled: !!orgId,
  });
}

/** An organization's unit types, used to resolve each unit's category label. */
export function useUnitTypesQuery(
  orgId: string | undefined,
  level?: UnitLevel,
) {
  return useQuery({
    queryKey: inventoryKeys.unitTypes(orgId ?? "", level),
    queryFn: () => fetchUnitTypes(orgId as string, level),
    enabled: !!orgId,
  });
}

/** One unit's aggregated overview (items + child units). Idle until both an org
 *  id and a unit id are known. */
export function useUnitOverviewQuery(
  orgId: string | undefined,
  unitId: string | undefined,
) {
  return useQuery({
    queryKey: inventoryKeys.overview(orgId ?? "", unitId ?? ""),
    queryFn: () => fetchUnitOverview(orgId as string, unitId as string),
    enabled: !!orgId && !!unitId,
  });
}
