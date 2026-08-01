import { resolveGateCopy } from "../subscription-gate-copy";

describe("resolveGateCopy", () => {
  it("returns the default copy for locations", () => {
    const copy = resolveGateCopy("locations");
    expect(copy.title).toBe("Location limit reached");
    expect(copy.body).toContain("locations");
    expect(copy.upgradeLabel).toBe("Upgrade plan");
    expect(copy.dismissLabel).toBe("Not now");
  });

  it("returns distinct default copy per resource", () => {
    expect(resolveGateCopy("items").title).toBe("Item limit reached");
    expect(resolveGateCopy("members").title).toBe("Member limit reached");
  });

  it("applies a single override without dropping the other fields", () => {
    const copy = resolveGateCopy("items", { title: "Catalog is full" });
    expect(copy.title).toBe("Catalog is full");
    // untouched fields keep their defaults
    expect(copy.body).toContain("items");
    expect(copy.upgradeLabel).toBe("Upgrade plan");
    expect(copy.dismissLabel).toBe("Not now");
  });

  it("can override button labels too", () => {
    const copy = resolveGateCopy("locations", {
      upgradeLabel: "See plans",
      dismissLabel: "Cancel",
    });
    expect(copy.upgradeLabel).toBe("See plans");
    expect(copy.dismissLabel).toBe("Cancel");
    expect(copy.title).toBe("Location limit reached");
  });

  it("returns default copy for the new org-wide resources", () => {
    const uom = resolveGateCopy("units_of_measure");
    expect(uom.title).toBe("Unit-of-measure limit reached");
    expect(uom.body).toContain("units of measure");
    expect(uom.upgradeLabel).toBe("Upgrade plan");

    const types = resolveGateCopy("unit_types");
    expect(types.title).toBe("Unit-type limit reached");
    expect(types.body).toContain("unit types");
  });

  it("returns default copy for titles", () => {
    const titles = resolveGateCopy("titles");
    expect(titles.title).toBe("Title limit reached");
    expect(titles.body).toContain("titles");
    expect(titles.upgradeLabel).toBe("Upgrade plan");
  });
});
