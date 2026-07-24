/**
 * Warning shown in the delete-confirm step of the edit-unit-type sheet. A unit
 * type is guarded server-side (409), not cascaded: it can only be deleted once
 * no inventory units are assigned to it. `noun` is the level-specific label
 * (e.g. "sub-unit type"). Extracted here so it is unit-testable and
 * single-sourced.
 */
export function unitTypeDeleteWarning(noun: string): string {
  return (
    `This can't be undone. A ${noun} can only be deleted while no units are ` +
    "assigned to it. If any units still use this type, the delete will be " +
    "blocked until you reassign those units first."
  );
}
