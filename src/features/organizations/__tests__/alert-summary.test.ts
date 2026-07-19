import { alertSegments, hasAlerts } from "../alert-summary";
import type { AlertSummary } from "../types";

function makeSummary(over: Partial<AlertSummary> = {}): AlertSummary {
  return {
    out_of_stock_count: 0,
    below_par_count: 0,
    expiring_soon_count: 0,
    total_count: 0,
    locations_affected_count: 0,
    ...over,
  };
}

describe("hasAlerts", () => {
  it("is false when the total is zero", () => {
    expect(hasAlerts(makeSummary())).toBe(false);
  });

  it("is true when the total is positive", () => {
    expect(hasAlerts(makeSummary({ total_count: 3 }))).toBe(true);
  });
});

describe("alertSegments", () => {
  it("returns the three categories in display order", () => {
    expect(alertSegments(makeSummary()).map((s) => s.key)).toEqual([
      "out_of_stock",
      "below_par",
      "expiring_soon",
    ]);
  });

  it("computes each category's fraction of the total", () => {
    const segs = alertSegments(
      makeSummary({
        out_of_stock_count: 5,
        below_par_count: 8,
        expiring_soon_count: 4,
        total_count: 17,
      }),
    );
    expect(segs[0].count).toBe(5);
    expect(segs[0].fraction).toBeCloseTo(5 / 17);
    expect(segs[1].fraction).toBeCloseTo(8 / 17);
    expect(segs[2].fraction).toBeCloseTo(4 / 17);
  });

  it("uses zero fractions when there are no alerts (no divide-by-zero)", () => {
    expect(alertSegments(makeSummary()).every((s) => s.fraction === 0)).toBe(
      true,
    );
  });
});
