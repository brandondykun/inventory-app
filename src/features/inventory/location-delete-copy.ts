/**
 * Warning shown in the delete-confirm step of the location actions sheet.
 * Enumerates the server-side cascade (see the InventoryUnit `on_delete=CASCADE`
 * graph in ../api) so the user understands the blast radius before confirming.
 * Extracted here so it is unit-testable and single-sourced.
 */
export const LOCATION_DELETE_WARNING =
  "This can't be undone. Deleting this location also permanently deletes " +
  "everything inside it: all sub-locations, current stock on hand, count " +
  "history and submissions, its par template and par lines, and any alerts. " +
  "Catalog items themselves are not deleted.";
