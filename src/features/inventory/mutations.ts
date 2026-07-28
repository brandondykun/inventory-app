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
  deleteInventoryUnit,
  deleteItem,
  deleteParLine,
  deleteUnitOfMeasure,
  deleteUnitType,
  updateInventoryUnit,
  updateItem,
  updateParLine,
  updateUnitOfMeasure,
  updateUnitType,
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
  UpdateInventoryUnitRequest,
  UpdateItemRequest,
  UpdateParLineRequest,
  UpdateUnitOfMeasureRequest,
  UpdateUnitTypeRequest,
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
 * Delete an inventory unit ("location" or subdivision). The server cascades the
 * delete (sub-units, par template/lines, stock, adjustments, submissions,
 * alerts). On success, refresh the list; if the unit had a parent, refresh that
 * parent's detail (its child cards + subtree counts change). A deleted
 * top-level location moves org-wide usage, so refetch the entitlements gate —
 * mirroring `useCreateInventoryUnitMutation`. Idle until an org id is known.
 */
export function useDeleteInventoryUnitMutation(orgId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ unitId }: { unitId: string; parent: string | null }) =>
      deleteInventoryUnit(orgId as string, unitId),
    onSuccess: (_data, { parent }) => {
      queryClient.invalidateQueries({
        queryKey: inventoryKeys.units(orgId ?? ""),
      });
      if (parent) {
        queryClient.invalidateQueries({
          queryKey: inventoryKeys.overview(orgId ?? "", parent),
        });
      } else {
        queryClient.invalidateQueries({
          queryKey: organizationKeys.subscription(orgId ?? ""),
        });
      }
    },
  });
}

/**
 * Edit an inventory unit ("location" or subdivision). On success, refresh the
 * unit's own overview (the screen the editor returns to — it stays mounted
 * behind the modal, so the refetch overlaps the dismiss animation). Then,
 * depending on whether the unit is nested: a top-level location refreshes the
 * units list (the Inventory card shows the name and type — that list only
 * ever holds top-level units, so a sub-unit edit can't change it); a sub-unit
 * instead refreshes its parent's overview (whose sub-unit card shows the
 * name). Editing doesn't move org-wide usage, so the subscription gate is left
 * alone — unlike create and delete. Idle until an org id is known.
 */
export function useUpdateInventoryUnitMutation(orgId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      unitId,
      payload,
    }: {
      unitId: string;
      parent: string | null;
      payload: UpdateInventoryUnitRequest;
    }) => updateInventoryUnit(orgId as string, unitId, payload),
    onSuccess: (_data, { unitId, parent }) => {
      queryClient.invalidateQueries({
        queryKey: inventoryKeys.overview(orgId ?? "", unitId),
      });
      if (parent) {
        queryClient.invalidateQueries({
          queryKey: inventoryKeys.overview(orgId ?? "", parent),
        });
      } else {
        queryClient.invalidateQueries({
          queryKey: inventoryKeys.units(orgId ?? ""),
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
 * Update a unit type (PATCH). Refetch every unit-types list (all levels and
 * search terms, by prefix) so the managers and pickers reflect the change.
 * Editing name/description doesn't move org-wide usage, so the subscription gate
 * is left alone.
 */
export function useUpdateUnitTypeMutation(orgId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: UpdateUnitTypeRequest;
    }) => updateUnitType(orgId as string, id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [...inventoryKeys.all, "unit-types", orgId ?? ""],
      });
    },
  });
}

/**
 * Delete a unit type. Refetch every unit-types list and the entitlements gate
 * (org-wide usage drops). A 409 (still assigned to inventory units) rejects the
 * mutation; the caller renders getErrorMessage(error) inline.
 */
export function useDeleteUnitTypeMutation(orgId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteUnitType(orgId as string, id),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [...inventoryKeys.all, "unit-types", orgId ?? ""],
      });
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
      queryClient.invalidateQueries({
        queryKey: [...inventoryKeys.all, "units-of-measure", orgId ?? ""],
      });
      // A new unit of measure moves org-wide usage — refetch the entitlements gate.
      queryClient.invalidateQueries({
        queryKey: organizationKeys.subscription(orgId ?? ""),
      });
    },
  });
}

/** Update a unit of measure; refetch all units-of-measure lists (any search term). */
export function useUpdateUnitOfMeasureMutation(orgId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: UpdateUnitOfMeasureRequest;
    }) => updateUnitOfMeasure(orgId as string, id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [...inventoryKeys.all, "units-of-measure", orgId ?? ""],
      });
    },
  });
}

/**
 * Delete a unit of measure. Refetch all units-of-measure lists and the
 * entitlements gate (org-wide usage drops). A 409 (still referenced) rejects the
 * mutation; the caller renders getErrorMessage(error) inline.
 */
export function useDeleteUnitOfMeasureMutation(orgId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteUnitOfMeasure(orgId as string, id),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [...inventoryKeys.all, "units-of-measure", orgId ?? ""],
      });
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

/**
 * Edit a catalog item (PATCH). On success, write the returned item into its
 * detail cache and invalidate every item-search list (all search terms, by
 * prefix) so the Catalog reflects the change. Editing doesn't move the org-wide
 * item count, so the subscription gate is left alone. Idle until an org id is
 * known.
 */
export function useUpdateItemMutation(orgId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      itemId,
      payload,
    }: {
      itemId: string;
      payload: UpdateItemRequest;
    }) => updateItem(orgId as string, itemId, payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(
        inventoryKeys.item(orgId ?? "", updated.id),
        updated,
      );
      queryClient.invalidateQueries({
        queryKey: [...inventoryKeys.all, "items", orgId ?? ""],
      });
    },
  });
}

/**
 * Delete a catalog item (DELETE). On success invalidate the item-search lists so
 * it drops out of the Catalog, and the subscription (the org-wide item count
 * falls). A 409 — the item is still referenced — is thrown for the caller to
 * surface; it never reaches here. Idle until an org id is known.
 */
export function useDeleteItemMutation(orgId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (itemId: string) => deleteItem(orgId as string, itemId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [...inventoryKeys.all, "items", orgId ?? ""],
      });
      queryClient.invalidateQueries({
        queryKey: organizationKeys.subscription(orgId ?? ""),
      });
    },
  });
}
