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

describe("inventoryKeys.unitTypes", () => {
  it("omitted level/search default to 'all' and an empty term", () => {
    expect(inventoryKeys.unitTypes("org-1")).toEqual([
      "inventory",
      "unit-types",
      "org-1",
      "all",
      "",
    ]);
  });

  it("includes level and search so each variant caches independently", () => {
    expect(inventoryKeys.unitTypes("org-1", "sub", "shel")).toEqual([
      "inventory",
      "unit-types",
      "org-1",
      "sub",
      "shel",
    ]);
    expect(inventoryKeys.unitTypes("org-1", "sub")).not.toEqual(
      inventoryKeys.unitTypes("org-1", "top"),
    );
    expect(inventoryKeys.unitTypes("org-1", "sub", "shel")).not.toEqual(
      inventoryKeys.unitTypes("org-1", "sub", "box"),
    );
  });

  it("shares a prefix across levels so a broad invalidation matches all", () => {
    const prefix = ["inventory", "unit-types", "org-1"];
    expect(inventoryKeys.unitTypes("org-1", "sub").slice(0, 3)).toEqual(prefix);
    expect(inventoryKeys.unitTypes("org-1", "top").slice(0, 3)).toEqual(prefix);
  });
});
