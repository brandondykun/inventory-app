import { unitTypeDeleteWarning } from "../unit-type-delete-copy";

describe("unitTypeDeleteWarning", () => {
  it("states the delete is permanent / irreversible", () => {
    expect(unitTypeDeleteWarning("sub-unit type")).toMatch(/can't be undone/i);
  });

  it("explains it can't be deleted while units are assigned", () => {
    expect(unitTypeDeleteWarning("sub-unit type")).toMatch(
      /no units are assigned|reassign/i,
    );
  });

  it("uses the level-specific noun it is given", () => {
    expect(unitTypeDeleteWarning("sub-unit type")).toMatch(/a sub-unit type/i);
    expect(unitTypeDeleteWarning("unit type")).toMatch(/a unit type/i);
  });
});
