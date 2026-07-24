import { UOM_DELETE_WARNING } from "../uom-delete-copy";

describe("UOM_DELETE_WARNING", () => {
  it("states the delete is permanent / irreversible", () => {
    expect(UOM_DELETE_WARNING).toMatch(/can't be undone/i);
  });

  it("explains it can't be deleted while still in use", () => {
    expect(UOM_DELETE_WARNING).toMatch(/still in use|still referenced|in use/i);
  });

  it("names example referencing records", () => {
    for (const term of [/items/i, /par/i, /stock/i]) {
      expect(UOM_DELETE_WARNING).toMatch(term);
    }
  });
});
