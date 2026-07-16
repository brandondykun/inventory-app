import {
  canAddResource,
  isAtLimit,
  remaining,
  subscriptionActive,
} from "../entitlements";
import type { Subscription, SubscriptionStatus } from "../types";

function makeSub(overrides: Partial<Subscription> = {}): Subscription {
  return {
    plan: { tier: "free", name: "Free" },
    status: "active",
    limits: { locations: 2, items: 25, members: 3, subdivisions: 5 },
    usage: { locations: 1, items: 1, members: 1 },
    ...overrides,
  };
}

describe("canAddResource / isAtLimit", () => {
  it("allows when usage is under the limit", () => {
    const sub = makeSub({ usage: { locations: 1, items: 1, members: 1 } });
    expect(canAddResource(sub, "items")).toBe(true);
    expect(isAtLimit(sub, "items")).toBe(false);
  });

  it("blocks when usage equals the limit", () => {
    const sub = makeSub({ usage: { locations: 2, items: 25, members: 3 } });
    expect(canAddResource(sub, "locations")).toBe(false);
    expect(isAtLimit(sub, "locations")).toBe(true);
  });

  it("blocks defensively when usage exceeds the limit", () => {
    const sub = makeSub({ usage: { locations: 5, items: 1, members: 1 } });
    expect(canAddResource(sub, "locations")).toBe(false);
  });

  it("allows unlimited (null) limits regardless of usage", () => {
    const sub = makeSub({
      limits: { locations: null, items: null, members: null, subdivisions: null },
      usage: { locations: 999, items: 999, members: 999 },
    });
    expect(canAddResource(sub, "items")).toBe(true);
    expect(isAtLimit(sub, "items")).toBe(false);
  });
});

describe("remaining", () => {
  it("returns units left under the limit", () => {
    const sub = makeSub({ usage: { locations: 1, items: 10, members: 1 } });
    expect(remaining(sub, "items")).toBe(15);
  });

  it("returns null for unlimited limits", () => {
    const sub = makeSub({
      limits: { locations: null, items: 25, members: 3, subdivisions: 5 },
    });
    expect(remaining(sub, "locations")).toBeNull();
  });

  it("clamps to 0 when at or over the limit (never negative)", () => {
    const sub = makeSub({ usage: { locations: 5, items: 25, members: 1 } });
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
