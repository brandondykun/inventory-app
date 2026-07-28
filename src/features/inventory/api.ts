import { isAxiosError } from "axios";

import { apiClient } from "@/api/client";
import type { Paginated } from "@/features/organizations/types";

import type {
  CreateInventoryUnitRequest,
  CreateItemRequest,
  CreateParLineRequest,
  CreateStockAdjustmentRequest,
  CreateUnitOfMeasureRequest,
  CreateUnitTypeRequest,
  InventoryUnit,
  Item,
  ParTemplateDetail,
  ParTemplateLine,
  StockAdjustment,
  StockLot,
  UnitLevel,
  UnitOfMeasure,
  UnitOverview,
  UnitType,
  UpdateInventoryUnitRequest,
  UpdateItemRequest,
  UpdateParLineRequest,
  UpdateUnitOfMeasureRequest,
  UpdateUnitTypeRequest,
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
 * An organization's unit types, used to label each unit's category and to power
 * the unit-type managers. Types are few per org, so a single large page is
 * fetched rather than paged. `level` scopes to "top"/"sub" (omit for both);
 * `search` is a case-insensitive name/description match (omit for all).
 */
export async function fetchUnitTypes(
  orgId: string,
  level?: UnitLevel,
  search = "",
): Promise<Paginated<UnitType>> {
  const { data } = await apiClient.get<Paginated<UnitType>>(
    `/api/organizations/${orgId}/unit-types/`,
    {
      params: {
        page_size: 100,
        ...(level ? { level } : {}),
        ...(search ? { search } : {}),
      },
    },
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

/** Update a unit type (partial — send only changed fields). Returns the type. */
export async function updateUnitType(
  orgId: string,
  id: string,
  payload: UpdateUnitTypeRequest,
): Promise<UnitType> {
  const { data } = await apiClient.patch<UnitType>(
    `/api/organizations/${orgId}/unit-types/${id}/`,
    payload,
  );
  return data;
}

/**
 * Delete a unit type (DELETE → 204). The server returns 409 when the type is
 * still assigned to inventory units; callers surface that message (which names
 * how many units) via getErrorMessage and ask the user to reassign first.
 */
export async function deleteUnitType(
  orgId: string,
  id: string,
): Promise<void> {
  await apiClient.delete(`/api/organizations/${orgId}/unit-types/${id}/`);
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

/** One catalog item by id (GET detail) — the edit screen's source of truth. */
export async function fetchItem(orgId: string, itemId: string): Promise<Item> {
  const { data } = await apiClient.get<Item>(
    `/api/organizations/${orgId}/items/${itemId}/`,
  );
  return data;
}

/** Edit a catalog item (PATCH — send only changed fields). Returns the item. */
export async function updateItem(
  orgId: string,
  itemId: string,
  payload: UpdateItemRequest,
): Promise<Item> {
  const { data } = await apiClient.patch<Item>(
    `/api/organizations/${orgId}/items/${itemId}/`,
    payload,
  );
  return data;
}

/**
 * Delete a catalog item (DELETE → 204). Throws on 409 when the item is still
 * referenced by other records (par lines, stock); the caller surfaces that
 * detail and asks the user to remove the references first.
 */
export async function deleteItem(
  orgId: string,
  itemId: string,
): Promise<void> {
  await apiClient.delete(`/api/organizations/${orgId}/items/${itemId}/`);
}

/**
 * Edit an inventory unit ("location" or subdivision) — PATCH on the same detail
 * endpoint delete uses (`InventoryUnitDetailView`, a RetrieveUpdateDestroy
 * view). Send the full set of editable fields; a blank `description` clears it.
 */
export async function updateInventoryUnit(
  orgId: string,
  unitId: string,
  payload: UpdateInventoryUnitRequest,
): Promise<InventoryUnit> {
  const { data } = await apiClient.patch<InventoryUnit>(
    `/api/organizations/${orgId}/units/${unitId}/`,
    payload,
  );
  return data;
}

/**
 * Delete an inventory unit ("location" or subdivision) (DELETE → 204). The
 * server cascades: all descendant sub-units, this unit's par template and par
 * lines, stock lots, adjustments, count submissions, and alerts are removed.
 * Catalog items themselves are not deleted.
 */
export async function deleteInventoryUnit(
  orgId: string,
  unitId: string,
): Promise<void> {
  await apiClient.delete(`/api/organizations/${orgId}/units/${unitId}/`);
}

/** An organization's units of measure (few per org — a single large page). */
export async function fetchUnitsOfMeasure(
  orgId: string,
  search = "",
): Promise<Paginated<UnitOfMeasure>> {
  const { data } = await apiClient.get<Paginated<UnitOfMeasure>>(
    `/api/organizations/${orgId}/units-of-measure/`,
    { params: { page_size: 100, ...(search ? { search } : {}) } },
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

/** Update a unit of measure (partial). */
export async function updateUnitOfMeasure(
  orgId: string,
  id: string,
  payload: UpdateUnitOfMeasureRequest,
): Promise<UnitOfMeasure> {
  const { data } = await apiClient.patch<UnitOfMeasure>(
    `/api/organizations/${orgId}/units-of-measure/${id}/`,
    payload,
  );
  return data;
}

/**
 * Delete a unit of measure. The server returns 409 when it is still referenced
 * (items, par-template lines, stock lots/adjustments, submissions); callers
 * surface that message via getErrorMessage.
 */
export async function deleteUnitOfMeasure(
  orgId: string,
  id: string,
): Promise<void> {
  await apiClient.delete(`/api/organizations/${orgId}/units-of-measure/${id}/`);
}

/**
 * A unit's stock-adjustment ledger for one item, newest first (the API orders by
 * `-created_at`), for the item-details Recent activity feed. Paged; this fetches
 * the first page — the feed shows the most recent entries.
 */
export async function fetchItemAdjustments(
  orgId: string,
  unitId: string,
  itemId: string,
): Promise<Paginated<StockAdjustment>> {
  const { data } = await apiClient.get<Paginated<StockAdjustment>>(
    `/api/organizations/${orgId}/units/${unitId}/adjustments/`,
    { params: { item: itemId } },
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

/**
 * An item's stock lots within one unit (each a batch keyed by expiration date +
 * lot number). Used by the Item Details adjust sheet to pick which lot to add to
 * or use from. An item has few lots, so the first page is sufficient.
 */
export async function fetchItemStockLots(
  orgId: string,
  unitId: string,
  itemId: string,
): Promise<Paginated<StockLot>> {
  const { data } = await apiClient.get<Paginated<StockLot>>(
    `/api/organizations/${orgId}/units/${unitId}/stock-lots/`,
    { params: { item: itemId } },
  );
  return data;
}

/**
 * The par template owned by a unit, with its lines (each expanded with the
 * item + unit-of-measure). Returns `null` when the unit has no template — the
 * nested endpoint answers 404 in that case, which is a normal "empty" state
 * here rather than an error, so it's mapped to null instead of thrown.
 */
export async function fetchUnitParTemplate(
  orgId: string,
  unitId: string,
): Promise<ParTemplateDetail | null> {
  try {
    const { data } = await apiClient.get<ParTemplateDetail>(
      `/api/organizations/${orgId}/units/${unitId}/par-template/`,
    );
    return data;
  } catch (error) {
    if (isAxiosError(error) && error.response?.status === 404) return null;
    throw error;
  }
}

/**
 * Add a par line for a unit. The endpoint is unit-scoped: it derives the line's
 * `scope_unit` from the URL, resolves the unit's top-level root, and auto-creates
 * that root's par template if it doesn't exist yet — so this works uniformly for
 * top-level units and sub-units (the caller never manages the template directly).
 */
export async function createParLineForUnit(
  orgId: string,
  unitId: string,
  payload: CreateParLineRequest,
): Promise<ParTemplateLine> {
  const { data } = await apiClient.post<ParTemplateLine>(
    `/api/organizations/${orgId}/units/${unitId}/par-lines/`,
    payload,
  );
  return data;
}

/** Update a line's quantities (PATCH — only the changed fields are sent). */
export async function updateParLine(
  orgId: string,
  templateId: string,
  lineId: string,
  payload: UpdateParLineRequest,
): Promise<ParTemplateLine> {
  const { data } = await apiClient.patch<ParTemplateLine>(
    `/api/organizations/${orgId}/par-templates/${templateId}/lines/${lineId}/`,
    payload,
  );
  return data;
}

/** Remove a line from a template. */
export async function deleteParLine(
  orgId: string,
  templateId: string,
  lineId: string,
): Promise<void> {
  await apiClient.delete(
    `/api/organizations/${orgId}/par-templates/${templateId}/lines/${lineId}/`,
  );
}
