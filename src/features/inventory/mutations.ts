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
 * Create an inventory unit ("location") in the given organization. On success,
 * invalidate that org's units list so the Inventory screen refetches and shows
 * the new location. Idle until an org id is known.
 */
export function useCreateInventoryUnitMutation(orgId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateInventoryUnitRequest) =>
      createInventoryUnit(orgId as string, payload),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: inventoryKeys.units(orgId ?? ""),
      }),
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
      const key = inventoryKeys.unitTypes(orgId ?? "");
      queryClient.setQueryData<Paginated<UnitType>>(key, (prev) =>
        prev
          ? { ...prev, count: prev.count + 1, results: [...prev.results, created] }
          : prev,
      );
      queryClient.invalidateQueries({ queryKey: key });
    },
  });
}
