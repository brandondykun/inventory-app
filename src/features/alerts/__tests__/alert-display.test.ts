import {
  ALERT_STATUS_LABEL,
  ALERT_TYPE_LABEL,
  alertDetail,
  alertKind,
  alertPresentation,
  formatDateTime,
  formatLongDate,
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
    severity: "low",
    low_quantity_state: "below_par",
    status: "active",
    resolved_at: null,
    on_hand_quantity: "3.00",
    min_quantity: "2.00",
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

describe("formatLongDate", () => {
  it("qualifies the date with a year, in UTC", () => {
    expect(formatLongDate("2026-08-02")).toBe("Aug 2, 2026");
  });
});

describe("formatDateTime", () => {
  it("formats an ISO timestamp with date and time, in UTC", () => {
    expect(formatDateTime("2026-07-20T14:31:00Z")).toBe(
      "Jul 20, 2026, 2:31 PM",
    );
  });

  it("passes an unparseable value through unchanged", () => {
    expect(formatDateTime("nonsense")).toBe("nonsense");
  });
});

describe("enum labels", () => {
  it("maps raw alert_type values to human labels", () => {
    expect(ALERT_TYPE_LABEL.low_quantity).toBe("Low quantity");
    expect(ALERT_TYPE_LABEL.expiring_soon).toBe("Expiring soon");
  });

  it("maps raw status values to human labels", () => {
    expect(ALERT_STATUS_LABEL.active).toBe("Active");
    expect(ALERT_STATUS_LABEL.resolved).toBe("Resolved");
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
  it("maps each low-quantity band from low_quantity_state", () => {
    expect(alertKind(makeAlert({ low_quantity_state: "out_of_stock" }))).toBe(
      "out-of-stock",
    );
    expect(alertKind(makeAlert({ low_quantity_state: "below_min" }))).toBe(
      "below-min",
    );
    expect(alertKind(makeAlert({ low_quantity_state: "below_par" }))).toBe(
      "below-par",
    );
  });

  it("maps expiring alerts to expiring", () => {
    expect(
      alertKind(
        makeAlert({ alert_type: "expiring_soon", low_quantity_state: null }),
      ),
    ).toBe("expiring");
  });

  it("falls back to the on-hand heuristic when the band is missing", () => {
    expect(
      alertKind(
        makeAlert({ low_quantity_state: null, on_hand_quantity: "0.00" }),
      ),
    ).toBe("out-of-stock");
    expect(
      alertKind(
        makeAlert({ low_quantity_state: null, on_hand_quantity: "3.00" }),
      ),
    ).toBe("below-par");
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
    expect(
      alertPresentation(
        makeAlert({
          low_quantity_state: "out_of_stock",
          on_hand_quantity: "0.00",
        }),
      ),
    ).toEqual({
      kind: "out-of-stock",
      tone: "danger",
      badgeLabel: "Out of stock",
      detail: "On hand 0 / par 5 lb",
    });
  });

  it("tones a below-min alert as a danger", () => {
    const p = alertPresentation(makeAlert({ low_quantity_state: "below_min" }));
    expect(p.kind).toBe("below-min");
    expect(p.tone).toBe("danger");
    expect(p.badgeLabel).toBe("Below min");
  });

  it("tones a below-par alert as a warning", () => {
    const p = alertPresentation(makeAlert());
    expect(p.kind).toBe("below-par");
    expect(p.tone).toBe("warning");
    expect(p.badgeLabel).toBe("Below par");
  });
});
