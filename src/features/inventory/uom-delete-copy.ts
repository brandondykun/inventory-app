/**
 * Warning shown in the delete-confirm step of the edit-UOM sheet. A unit of
 * measure is guarded server-side (409), not cascaded: it can only be deleted
 * once nothing references it. Extracted here so it is unit-testable and
 * single-sourced.
 */
export const UOM_DELETE_WARNING =
  "This can't be undone. A unit of measure can only be deleted while it's not " +
  "in use. If any items, par templates, or stock still reference it, the " +
  "delete will be blocked until you remove those references first.";
