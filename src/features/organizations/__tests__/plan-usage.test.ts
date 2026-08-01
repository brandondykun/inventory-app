import { usageRow } from "../plan-usage";
import type { Subscription } from "../types";

function makeSub(over: Partial<Subscription> = {}): Subscription {
  return {
    plan: { tier: "free", name: "Free" },
    status: "active",
    limits: {
      locations: 1,
      items: 25,
      members: 3,
      titles: 10,
      units_of_measure: 5,
      unit_types: 2,
      subdivisions: 2,
      items_per_unit: 10,
    },
    usage: {
      locations: 1,
      items: 18,
      members: 3,
      titles: 4,
      units_of_measure: 4,
      unit_types: 2,
    },
    ...over,
  };
}

describe("usageRow", () => {
  it("reads usage and limit for a resource", () => {
    const row = usageRow(makeSub(), "items");
    expect(row.used).toBe(18);
    expect(row.limit).toBe(25);
    expect(row.capLabel).toBe("25");
    expect(row.atLimit).toBe(false);
  });

  it("flags a resource that has reached its cap", () => {
    expect(usageRow(makeSub(), "members").atLimit).toBe(true);
  });

  it("renders an unlimited (null) cap as ∞ and is never at-limit", () => {
    const base = makeSub();
    const sub = makeSub({ limits: { ...base.limits, items: null } });
    const row = usageRow(sub, "items");
    expect(row.capLabel).toBe("∞");
    expect(row.atLimit).toBe(false);
  });

  it("reads the titles row like any other counted resource", () => {
    const row = usageRow(makeSub(), "titles");
    expect(row.used).toBe(4);
    expect(row.limit).toBe(10);
    expect(row.capLabel).toBe("10");
    expect(row.atLimit).toBe(false);
  });
});
