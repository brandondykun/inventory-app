import { inventoryKeys } from "../queries";

describe("inventoryKeys.unitsOfMeasure", () => {
  it("omitted search is backward-compatible with a trailing empty term", () => {
    expect(inventoryKeys.unitsOfMeasure("org-1")).toEqual([
      "inventory",
      "units-of-measure",
      "org-1",
      "",
    ]);
  });

  it("includes the search term so each term caches independently", () => {
    expect(inventoryKeys.unitsOfMeasure("org-1", "ea")).toEqual([
      "inventory",
      "units-of-measure",
      "org-1",
      "ea",
    ]);
    expect(inventoryKeys.unitsOfMeasure("org-1", "ea")).not.toEqual(
      inventoryKeys.unitsOfMeasure("org-1", "cs"),
    );
  });
});
