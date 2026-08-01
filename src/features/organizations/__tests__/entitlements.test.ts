import {
  canAddResource,
  isAtLimit,
  remaining,
  subscriptionActive,
} from "../entitlements";
import type {
  CountedResource,
  LimitedResource,
  Subscription,
  SubscriptionStatus,
} from "../types";

const DEFAULT_LIMITS: Record<LimitedResource, number | null> = {
  locations: 2,
  items: 25,
  members: 3,
  titles: 5,
  subdivisions: 5,
  items_per_unit: 15,
  units_of_measure: 10,
  unit_types: 15,
};

const DEFAULT_USAGE: Record<CountedResource, number> = {
  locations: 1,
  items: 1,
  members: 1,
  titles: 1,
  units_of_measure: 1,
  unit_types: 1,
};

/** Build a Subscription, shallow-merging only the limit/usage keys a test cares about. */
function makeSub(overrides: {
  status?: SubscriptionStatus;
  limits?: Partial<Record<LimitedResource, number | null>>;
  usage?: Partial<Record<CountedResource, number>>;
} = {}): Subscription {
  return {
    plan: { tier: "free", name: "Free" },
    status: overrides.status ?? "active",
    limits: { ...DEFAULT_LIMITS, ...overrides.limits },
    usage: { ...DEFAULT_USAGE, ...overrides.usage },
  };
}

describe("canAddResource / isAtLimit", () => {
  it("allows when usage is under the limit", () => {
    const sub = makeSub({ usage: { items: 1 } });
    expect(canAddResource(sub, "items")).toBe(true);
    expect(isAtLimit(sub, "items")).toBe(false);
  });

  it("blocks when usage equals the limit", () => {
    const sub = makeSub({ usage: { locations: 2 } });
    expect(canAddResource(sub, "locations")).toBe(false);
    expect(isAtLimit(sub, "locations")).toBe(true);
  });

  it("blocks defensively when usage exceeds the limit", () => {
    const sub = makeSub({ usage: { locations: 5 } });
    expect(canAddResource(sub, "locations")).toBe(false);
  });

  it("allows unlimited (null) limits regardless of usage", () => {
    const sub = makeSub({
      limits: { items: null },
      usage: { items: 999 },
    });
    expect(canAddResource(sub, "items")).toBe(true);
    expect(isAtLimit(sub, "items")).toBe(false);
  });

  it("gates the new org-wide counted resources", () => {
    const sub = makeSub({
      limits: { units_of_measure: 10, unit_types: 15 },
      usage: { units_of_measure: 10, unit_types: 4 },
    });
    expect(canAddResource(sub, "units_of_measure")).toBe(false);
    expect(isAtLimit(sub, "units_of_measure")).toBe(true);
    expect(canAddResource(sub, "unit_types")).toBe(true);
  });
});

describe("remaining", () => {
  it("returns units left under the limit", () => {
    const sub = makeSub({ usage: { items: 10 } });
    expect(remaining(sub, "items")).toBe(15);
  });

  it("computes remaining for the new counted resources", () => {
    const sub = makeSub({
      limits: { unit_types: 15 },
      usage: { unit_types: 6 },
    });
    expect(remaining(sub, "unit_types")).toBe(9);
  });

  it("returns null for unlimited limits", () => {
    const sub = makeSub({ limits: { locations: null } });
    expect(remaining(sub, "locations")).toBeNull();
  });

  it("clamps to 0 when at or over the limit (never negative)", () => {
    const sub = makeSub({ usage: { locations: 5, items: 25 } });
    expect(remaining(sub, "locations")).toBe(0);
    expect(remaining(sub, "items")).toBe(0);
  });
});

describe("subscriptionActive", () => {
  const cases: Array<[SubscriptionStatus, boolean]> = [
    ["active", true],
    ["trialing", true],
    ["past_due", false],
    ["canceled", false],
  ];
  it.each(cases)("status %s -> %s", (status, expected) => {
    expect(subscriptionActive(makeSub({ status }))).toBe(expected);
  });
});
