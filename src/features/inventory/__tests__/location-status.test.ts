import {
  getLocationStatusBadges,
  getLocationSubtitle,
} from "../location-status";

describe("getLocationStatusBadges", () => {
  it("returns no badges when the summary fields are absent (pre-deploy)", () => {
    expect(getLocationStatusBadges({})).toEqual([]);
  });

  it("shows a muted 'No par template' badge when the location has no template", () => {
    expect(getLocationStatusBadges({ hasParTemplate: false })).toEqual([
      { kind: "no-template", label: "No par template", tone: "muted" },
    ]);
  });

  it("shows a warning badge counting items below par", () => {
    expect(
      getLocationStatusBadges({ hasParTemplate: true, belowParCount: 2 }),
    ).toEqual([{ kind: "below-par", label: "2 below par", tone: "warning" }]);
  });

  it("shows a danger badge counting items below min", () => {
    expect(
      getLocationStatusBadges({ hasParTemplate: true, belowMinCount: 3 }),
    ).toEqual([{ kind: "below-min", label: "3 below min", tone: "danger" }]);
  });

  it("orders below-min, then below-par, then expiring", () => {
    expect(
      getLocationStatusBadges({
        hasParTemplate: true,
        belowMinCount: 1,
        belowParCount: 2,
        expiringSoonCount: 1,
      }),
    ).toEqual([
      { kind: "below-min", label: "1 below min", tone: "danger" },
      { kind: "below-par", label: "2 below par", tone: "warning" },
      { kind: "expiring", label: "1 expiring", tone: "danger" },
    ]);
  });

  it("shows a danger badge counting items expiring soon", () => {
    expect(
      getLocationStatusBadges({ hasParTemplate: true, expiringSoonCount: 1 }),
    ).toEqual([{ kind: "expiring", label: "1 expiring", tone: "danger" }]);
  });

  it("shows below-par and expiring together, below-par first", () => {
    expect(
      getLocationStatusBadges({
        hasParTemplate: true,
        belowParCount: 2,
        expiringSoonCount: 1,
      }),
    ).toEqual([
      { kind: "below-par", label: "2 below par", tone: "warning" },
      { kind: "expiring", label: "1 expiring", tone: "danger" },
    ]);
  });

  it("shows a success 'At par' badge when a template exists and nothing is wrong", () => {
    expect(
      getLocationStatusBadges({
        hasParTemplate: true,
        belowParCount: 0,
        expiringSoonCount: 0,
      }),
    ).toEqual([{ kind: "at-par", label: "At par", tone: "success" }]);
  });

  it("treats missing counts on a templated location as zero (at par)", () => {
    expect(getLocationStatusBadges({ hasParTemplate: true })).toEqual([
      { kind: "at-par", label: "At par", tone: "success" },
    ]);
  });

  it("shows a muted 'No items' badge when the location holds no items", () => {
    expect(
      getLocationStatusBadges({ hasParTemplate: true, itemCount: 0 }),
    ).toEqual([{ kind: "no-items", label: "No items", tone: "muted" }]);
  });

  it("shows both 'No items' and 'No par template' for an empty, template-less location", () => {
    expect(
      getLocationStatusBadges({ hasParTemplate: false, itemCount: 0 }),
    ).toEqual([
      { kind: "no-items", label: "No items", tone: "muted" },
      { kind: "no-template", label: "No par template", tone: "muted" },
    ]);
  });

  it("does not treat an absent item count as empty (pre-deploy)", () => {
    expect(
      getLocationStatusBadges({ hasParTemplate: false, itemCount: undefined }),
    ).toEqual([{ kind: "no-template", label: "No par template", tone: "muted" }]);
  });
});

describe("getLocationSubtitle", () => {
  it("joins the unit type and item count", () => {
    expect(getLocationSubtitle("ALS Ambulance", 48)).toBe(
      "ALS Ambulance · 48 items",
    );
  });

  it("uses the singular 'item' for a count of one", () => {
    expect(getLocationSubtitle("Supply room", 1)).toBe("Supply room · 1 item");
  });

  it("shows the type alone when the count is absent (pre-deploy)", () => {
    expect(getLocationSubtitle("ALS Ambulance", undefined)).toBe(
      "ALS Ambulance",
    );
  });

  it("falls back to 'Location' when the type is unknown", () => {
    expect(getLocationSubtitle(undefined, undefined)).toBe("Location");
  });

  it("still shows a count when the type is unknown", () => {
    expect(getLocationSubtitle(undefined, 3)).toBe("Location · 3 items");
  });
});
