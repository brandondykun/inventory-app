import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { Paginated } from "@/features/organizations/types";
import { organizationKeys } from "@/features/organizations/queries";

import {
  createInventoryUnit,
  createItem,
  createParLineForUnit,
  createStockAdjustment,
  createUnitOfMeasure,
  createUnitType,
  deleteParLine,
  updateParLine,
} from "./api";
import { inventoryKeys } from "./queries";
import type {
  CreateInventoryUnitRequest,
  CreateItemRequest,
  CreateParLineRequest,
  CreateStockAdjustmentRequest,
  CreateUnitOfMeasureRequest,
  CreateUnitTypeRequest,
  UnitOfMeasure,
  UnitType,
  UpdateParLineRequest,
} from "./types";

/**
 * Create an inventory unit ("location" or, when `parent` is set, a nested
 * "subdivision") in the given organization. On success, invalidate that org's
 * units list so the Inventory screen refetches and shows the new unit; when
 * the unit was created under a parent, also invalidate the parent's overview
 * so its detail screen shows the new child card and updated counts. Idle
 * until an org id is known.
 */
export function useCreateInventoryUnitMutation(orgId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateInventoryUnitRequest) =>
      createInventoryUnit(orgId as string, payload),
    onSuccess: (created) => {
      queryClient.invalidateQueries({
        queryKey: inventoryKeys.units(orgId ?? ""),
      });
      // A subdivision changes its parent's detail (new card + counts).
      if (created.parent) {
        queryClient.invalidateQueries({
          queryKey: inventoryKeys.overview(orgId ?? "", created.parent),
        });
      } else {
        // A top-level unit is a "location" — it moves org-wide usage, so the
        // entitlements gate must refetch. Subdivisions have no org-wide count.
        queryClient.invalidateQueries({
          queryKey: organizationKeys.subscription(orgId ?? ""),
        });
      }
    },
  });
}

/**
 * Create a unit type in the given organization. On success the new type is
 * inserted into the cached unit-types list immediately — so a picker can show
 * and auto-select it without waiting for a refetch — and the list is then
 * invalidated to reconcile with the server (ordering, etc.).
 */
export function useCreateUnitTypeMutation(orgId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateUnitTypeRequest) =>
      createUnitType(orgId as string, payload),
    onSuccess: (created) => {
      // Insert into the created type's level-specific list so the picker that
      // spawned this create shows and auto-selects it without a refetch.
      const levelKey = inventoryKeys.unitTypes(orgId ?? "", created.level);
      queryClient.setQueryData<Paginated<UnitType>>(levelKey, (prev) =>
        prev
          ? {
              ...prev,
              count: prev.count + 1,
              results: [...prev.results, created],
            }
          : prev,
      );
      // Prefix match reconciles every variant: the "top" and "sub" lists and
      // the "all" list the Inventory screen holds.
      queryClient.invalidateQueries({
        queryKey: [...inventoryKeys.all, "unit-types", orgId ?? ""],
      });
      // A new unit type moves org-wide usage — refetch the entitlements gate.
      queryClient.invalidateQueries({
        queryKey: organizationKeys.subscription(orgId ?? ""),
      });
    },
  });
}

/**
 * Create a catalog item. The inline create-item sheet hands the created item
 * straight back to the form (which auto-selects it), so there's no need to prime
 * the cache — just invalidate every item-search query (all search terms) by
 * prefix so the picker's lists refetch and include the new item.
 */
export function useCreateItemMutation(orgId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateItemRequest) =>
      createItem(orgId as string, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [...inventoryKeys.all, "items", orgId ?? ""],
      });
      // A new item moves org-wide usage — refetch the entitlements gate.
      queryClient.invalidateQueries({
        queryKey: organizationKeys.subscription(orgId ?? ""),
      });
    },
  });
}

/** Create a unit of measure; same cache-insert-then-invalidate pattern as items. */
export function useCreateUnitOfMeasureMutation(orgId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateUnitOfMeasureRequest) =>
      createUnitOfMeasure(orgId as string, payload),
    onSuccess: (created) => {
      const key = inventoryKeys.unitsOfMeasure(orgId ?? "");
      queryClient.setQueryData<Paginated<UnitOfMeasure>>(key, (prev) =>
        prev
          ? {
              ...prev,
              count: prev.count + 1,
              results: [created, ...prev.results],
            }
          : prev,
      );
      queryClient.invalidateQueries({ queryKey: key });
      // A new unit of measure moves org-wide usage — refetch the entitlements gate.
      queryClient.invalidateQueries({
        queryKey: organizationKeys.subscription(orgId ?? ""),
      });
    },
  });
}

/**
 * Add stock to a unit. On success invalidate every overview for the org (by
 * prefix), not just this unit's: a unit's item counts also surface on its
 * parent's detail (the sub-unit card's `direct_item_count`), and each ancestor's
 * header shows subtree totals that roll all the way up. Invalidating the whole
 * overview tree refetches the unit, its parent, and every ancestor so counts are
 * fresh wherever the user navigates back to. Idle until an org id (and unit id)
 * are known.
 */
export function useCreateStockAdjustmentMutation(
  orgId: string | undefined,
  unitId: string | undefined,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateStockAdjustmentRequest) =>
      createStockAdjustment(orgId as string, unitId as string, payload),
    onSuccess: () => {
      // On-hand roll-ups on this unit and every ancestor (overview tree).
      queryClient.invalidateQueries({
        queryKey: [...inventoryKeys.all, "overview", orgId ?? ""],
      });
      // The adjust sheet's lot list and the Item Details activity feed.
      queryClient.invalidateQueries({
        queryKey: [...inventoryKeys.all, "stock-lots", orgId ?? ""],
      });
      queryClient.invalidateQueries({
        queryKey: [...inventoryKeys.all, "adjustments", orgId ?? ""],
      });
    },
  });
}

/**
 * Add a par line for a unit (scoped to that unit; auto-creates the top-level
 * root's template server-side as needed). Invalidates this unit's par-template
 * and the org's overview tree — a new par line can change below-par roll-ups that
 * surface on this unit and every ancestor.
 */
export function useCreateParLineMutation(
  orgId: string | undefined,
  unitId: string | undefined,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateParLineRequest) =>
      createParLineForUnit(orgId as string, unitId as string, payload),
    onSuccess: () => invalidateParTemplate(queryClient, orgId, unitId),
  });
}

/** Update one line's quantities (used per changed line by the batched Save). */
export function useUpdateParLineMutation(
  orgId: string | undefined,
  unitId: string | undefined,
  templateId: string | undefined,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      lineId,
      payload,
    }: {
      lineId: string;
      payload: UpdateParLineRequest;
    }) => updateParLine(orgId as string, templateId as string, lineId, payload),
    onSuccess: () => invalidateParTemplate(queryClient, orgId, unitId),
  });
}

/** Remove a line from a template. */
export function useDeleteParLineMutation(
  orgId: string | undefined,
  unitId: string | undefined,
  templateId: string | undefined,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (lineId: string) =>
      deleteParLine(orgId as string, templateId as string, lineId),
    onSuccess: () => invalidateParTemplate(queryClient, orgId, unitId),
  });
}

/** Shared invalidation for par-line writes: the unit's template plus the org's
 *  overview tree (below-par counts roll up through every ancestor). */
function invalidateParTemplate(
  queryClient: ReturnType<typeof useQueryClient>,
  orgId: string | undefined,
  unitId: string | undefined,
) {
  queryClient.invalidateQueries({
    queryKey: inventoryKeys.unitParTemplate(orgId ?? "", unitId ?? ""),
  });
  queryClient.invalidateQueries({
    queryKey: [...inventoryKeys.all, "overview", orgId ?? ""],
  });
}
