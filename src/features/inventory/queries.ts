import {
  useInfiniteQuery,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from "@tanstack/react-query";

import type { Paginated } from "@/features/organizations/types";

import {
  fetchInventoryUnits,
  fetchItem,
  fetchItemAdjustments,
  fetchItemStockLots,
  fetchItems,
  fetchUnitOverview,
  fetchUnitParTemplate,
  fetchUnitTypes,
  fetchUnitsOfMeasure,
} from "./api";
import type { Item, UnitLevel } from "./types";

/** Feature-namespaced query keys — reads and invalidations share these. */
export const inventoryKeys = {
  all: ["inventory"] as const,
  units: (orgId: string) => [...inventoryKeys.all, "units", orgId] as const,
  unitTypes: (orgId: string, level?: UnitLevel, search = "") =>
    [
      ...inventoryKeys.all,
      "unit-types",
      orgId,
      level ?? "all",
      search,
    ] as const,
  overview: (orgId: string, unitId: string) =>
    [...inventoryKeys.all, "overview", orgId, unitId] as const,
  items: (orgId: string, search: string) =>
    [...inventoryKeys.all, "items", orgId, search] as const,
  item: (orgId: string, itemId: string) =>
    [...inventoryKeys.all, "item", orgId, itemId] as const,
  unitsOfMeasure: (orgId: string, search = "") =>
    [...inventoryKeys.all, "units-of-measure", orgId, search] as const,
  unitParTemplate: (orgId: string, unitId: string) =>
    [...inventoryKeys.all, "par-template", orgId, unitId] as const,
  itemAdjustments: (orgId: string, unitId: string, itemId: string) =>
    [...inventoryKeys.all, "adjustments", orgId, unitId, itemId] as const,
  stockLots: (orgId: string, unitId: string, itemId: string) =>
    [...inventoryKeys.all, "stock-lots", orgId, unitId, itemId] as const,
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

/**
 * An organization's unit types, used to resolve each unit's category label and
 * to power the unit-type managers. `level` scopes to a level; `search` ("" for
 * all) is part of the key so each term caches apart, mirroring the other
 * searchable lists.
 */
export function useUnitTypesQuery(
  orgId: string | undefined,
  level?: UnitLevel,
  search = "",
) {
  return useQuery({
    queryKey: inventoryKeys.unitTypes(orgId ?? "", level, search),
    queryFn: () => fetchUnitTypes(orgId as string, level, search),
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

/** An organization's catalog items, searched server-side and paged for infinite
 *  scroll. `search` ("" for all) is part of the key so each term caches apart. */
export function useItemsQuery(orgId: string | undefined, search: string) {
  return useInfiniteQuery({
    queryKey: inventoryKeys.items(orgId ?? "", search),
    queryFn: ({ pageParam }) => fetchItems(orgId as string, pageParam, search),
    initialPageParam: 1,
    getNextPageParam: (lastPage, _allPages, lastPageParam) =>
      lastPage.next ? lastPageParam + 1 : undefined,
    enabled: !!orgId,
  });
}

/**
 * A unit's stock-adjustment history for one item, newest first — the item
 * details screen's Recent activity feed. Idle until org, unit, and item ids are
 * all known.
 */
export function useItemAdjustmentsQuery(
  orgId: string | undefined,
  unitId: string | undefined,
  itemId: string | undefined,
) {
  return useQuery({
    queryKey: inventoryKeys.itemAdjustments(
      orgId ?? "",
      unitId ?? "",
      itemId ?? "",
    ),
    queryFn: () =>
      fetchItemAdjustments(orgId as string, unitId as string, itemId as string),
    enabled: !!orgId && !!unitId && !!itemId,
  });
}

/**
 * An item's stock lots within a unit — the Item Details adjust sheet's lot list.
 * `enabled` gates it to expiration-tracked items (non-tracked items adjust their
 * single implicit lot directly, without the sheet). Idle until all ids are known.
 */
export function useItemStockLotsQuery(
  orgId: string | undefined,
  unitId: string | undefined,
  itemId: string | undefined,
  enabled: boolean,
) {
  return useQuery({
    queryKey: inventoryKeys.stockLots(orgId ?? "", unitId ?? "", itemId ?? ""),
    queryFn: () =>
      fetchItemStockLots(orgId as string, unitId as string, itemId as string),
    enabled: !!orgId && !!unitId && !!itemId && enabled,
  });
}

/** An organization's units of measure. */
export function useUnitsOfMeasureQuery(
  orgId: string | undefined,
  search = "",
) {
  return useQuery({
    queryKey: inventoryKeys.unitsOfMeasure(orgId ?? "", search),
    queryFn: () => fetchUnitsOfMeasure(orgId as string, search),
    enabled: !!orgId,
  });
}

/**
 * One unit's par template (with lines). `data` is `null` when the unit has no
 * template yet — the screen shows the empty state in that case. Idle until both
 * an org id and a unit id are known.
 */
export function useUnitParTemplateQuery(
  orgId: string | undefined,
  unitId: string | undefined,
) {
  return useQuery({
    queryKey: inventoryKeys.unitParTemplate(orgId ?? "", unitId ?? ""),
    queryFn: () => fetchUnitParTemplate(orgId as string, unitId as string),
    enabled: !!orgId && !!unitId,
  });
}

/**
 * One catalog item by id — the edit screen's source of truth. `initialData` is
 * seeded from any items-list page already in the cache (across every search
 * term) so the edit form paints instantly; the detail fetch then reconciles.
 * Idle until both an org id and an item id are known.
 */
export function useItemQuery(
  orgId: string | undefined,
  itemId: string | undefined,
) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: inventoryKeys.item(orgId ?? "", itemId ?? ""),
    queryFn: () => fetchItem(orgId as string, itemId as string),
    enabled: !!orgId && !!itemId,
    initialData: () => {
      const lists = queryClient.getQueriesData<InfiniteData<Paginated<Item>>>({
        queryKey: [...inventoryKeys.all, "items", orgId ?? ""],
      });
      for (const [, data] of lists) {
        const found = data?.pages
          .flatMap((page) => page.results)
          .find((candidate) => candidate.id === itemId);
        if (found) return found;
      }
      return undefined;
    },
  });
}
