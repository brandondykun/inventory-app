import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { Paginated } from "@/features/organizations/types";

import { createInventoryUnit, createUnitType } from "./api";
import { inventoryKeys } from "./queries";
import type {
  CreateInventoryUnitRequest,
  CreateUnitTypeRequest,
  UnitType,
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
    },
  });
}
