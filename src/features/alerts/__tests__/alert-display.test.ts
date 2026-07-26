import {
  alertDetail,
  alertKind,
  alertPresentation,
  formatQty,
  formatShortDate,
  isOutOfStock,
  uomSuffix,
} from "../alert-display";
import type { Alert } from "../types";

function makeAlert(over: Partial<Alert> = {}): Alert {
  return {
    id: "a1",
    organization: "org1",
    unit: "u1",
    item: "i1",
    unit_of_measure: "uom1",
    item_name: "Flour",
    unit_name: "Dry Storage",
    unit_path: "Main Kitchen › Dry Storage",
    unit_of_measure_name: "pound",
    unit_of_measure_abbreviation: "lb",
    alert_type: "low_quantity",
    status: "active",
    resolved_at: null,
    on_hand_quantity: "3.00",
    threshold_quantity: "5.00",
    expiration_date: null,
    lot_number: "",
    created_at: "2026-07-24T18:22:38.524757Z",
    updated_at: "2026-07-24T18:22:38.524764Z",
    ...over,
  };
}

describe("formatQty", () => {
  it("drops trailing zeros", () => {
    expect(formatQty("3.00")).toBe("3");
    expect(formatQty("5.50")).toBe("5.5");
    expect(formatQty("0.00")).toBe("0");
  });

  it("passes through non-numeric strings unchanged", () => {
    expect(formatQty("n/a")).toBe("n/a");
  });
});

describe("uomSuffix", () => {
  it("returns the abbreviation when present", () => {
    expect(uomSuffix(makeAlert({ unit_of_measure_abbreviation: "lb" }))).toBe(
      "lb",
    );
  });

  it("returns null for an empty or missing abbreviation", () => {
    expect(
      uomSuffix(makeAlert({ unit_of_measure_abbreviation: "" })),
    ).toBeNull();
    expect(
      uomSuffix(makeAlert({ unit_of_measure_abbreviation: null })),
    ).toBeNull();
  });
});

describe("formatShortDate", () => {
  it("formats a date-only string in UTC", () => {
    expect(formatShortDate("2026-08-02")).toBe("Aug 2");
  });

  it("formats an ISO datetime in UTC", () => {
    expect(formatShortDate("2026-07-24T18:22:38.524757Z")).toBe("Jul 24");
  });
});

describe("isOutOfStock", () => {
  it("is true for a low-quantity alert at exactly 0 on hand", () => {
    expect(isOutOfStock(makeAlert({ on_hand_quantity: "0.00" }))).toBe(true);
  });

  it("is false when some stock remains", () => {
    expect(isOutOfStock(makeAlert({ on_hand_quantity: "3.00" }))).toBe(false);
  });

  it("is false for an expiring alert even at 0 on hand", () => {
    expect(
      isOutOfStock(
        makeAlert({ alert_type: "expiring_soon", on_hand_quantity: "0.00" }),
      ),
    ).toBe(false);
  });
});

describe("alertKind", () => {
  it("splits low-quantity into out-of-stock vs below-par", () => {
    expect(alertKind(makeAlert({ on_hand_quantity: "0.00" }))).toBe(
      "out-of-stock",
    );
    expect(alertKind(makeAlert({ on_hand_quantity: "3.00" }))).toBe(
      "below-par",
    );
  });

  it("maps expiring alerts to expiring", () => {
    expect(alertKind(makeAlert({ alert_type: "expiring_soon" }))).toBe(
      "expiring",
    );
  });
});

describe("alertDetail", () => {
  it("shows on-hand against par with the UOM appended once", () => {
    expect(alertDetail(makeAlert())).toBe("On hand 3 / par 5 lb");
  });

  it("omits the par clause when there is no threshold", () => {
    expect(alertDetail(makeAlert({ threshold_quantity: null }))).toBe(
      "On hand 3 lb",
    );
  });

  it("omits the UOM when there is no abbreviation", () => {
    expect(alertDetail(makeAlert({ unit_of_measure_abbreviation: null }))).toBe(
      "On hand 3 / par 5",
    );
  });

  it("shows expiry date and lot for expiring alerts", () => {
    expect(
      alertDetail(
        makeAlert({
          alert_type: "expiring_soon",
          expiration_date: "2026-08-02",
          lot_number: "A17",
        }),
      ),
    ).toBe("Expires Aug 2 · Lot A17");
  });

  it("omits the lot clause when lot_number is empty", () => {
    expect(
      alertDetail(
        makeAlert({
          alert_type: "expiring_soon",
          expiration_date: "2026-08-02",
        }),
      ),
    ).toBe("Expires Aug 2");
  });

  it("falls back when an expiring alert has no date", () => {
    expect(
      alertDetail(
        makeAlert({ alert_type: "expiring_soon", expiration_date: null }),
      ),
    ).toBe("Expiring soon");
  });
});

describe("alertPresentation", () => {
  it("bundles kind, tone, label and detail for an out-of-stock alert", () => {
    expect(alertPresentation(makeAlert({ on_hand_quantity: "0.00" }))).toEqual({
      kind: "out-of-stock",
      tone: "danger",
      badgeLabel: "Out of stock",
      detail: "On hand 0 / par 5 lb",
    });
  });

  it("tones a below-par alert as a warning", () => {
    const p = alertPresentation(makeAlert());
    expect(p.kind).toBe("below-par");
    expect(p.tone).toBe("warning");
    expect(p.badgeLabel).toBe("Below par");
  });
});
