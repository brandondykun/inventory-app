import { LOCATION_DELETE_WARNING } from "../location-delete-copy";

describe("LOCATION_DELETE_WARNING", () => {
  it("states the delete is permanent / irreversible", () => {
    expect(LOCATION_DELETE_WARNING).toMatch(/can't be undone/i);
  });

  it("names the cascaded resources", () => {
    for (const term of [
      /sub-locations/i,
      /stock/i,
      /submissions/i,
      /par/i,
      /alerts/i,
    ]) {
      expect(LOCATION_DELETE_WARNING).toMatch(term);
    }
  });

  it("clarifies catalog items are preserved", () => {
    expect(LOCATION_DELETE_WARNING).toMatch(/items.*not.*deleted/i);
  });
});
