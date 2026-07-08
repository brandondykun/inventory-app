import {
  buildAdjustmentPayload,
  buildItemPayload,
  toIsoDateString,
} from "../adjustment-payload";

describe("toIsoDateString", () => {
  it("formats a local date as YYYY-MM-DD", () => {
    expect(toIsoDateString(new Date(2026, 0, 5))).toBe("2026-01-05");
    expect(toIsoDateString(new Date(2026, 11, 31))).toBe("2026-12-31");
  });
});

describe("buildAdjustmentPayload", () => {
  const base = {
    item: "item-1",
    quantity: " 12 ",
    unitOfMeasure: "uom-1",
    tracksExpiration: false,
    expirationDate: null as Date | null,
  };

  it("builds an add payload without expiration when the item does not track it", () => {
    expect(buildAdjustmentPayload(base)).toEqual({
      item: "item-1",
      adjustment_type: "add",
      quantity: "12",
      unit_of_measure: "uom-1",
    });
  });

  it("includes expiration_date when tracked", () => {
    expect(
      buildAdjustmentPayload({
        ...base,
        tracksExpiration: true,
        expirationDate: new Date(2026, 5, 1),
      }),
    ).toEqual({
      item: "item-1",
      adjustment_type: "add",
      quantity: "12",
      unit_of_measure: "uom-1",
      expiration_date: "2026-06-01",
    });
  });
});

describe("buildItemPayload", () => {
  it("omits default_unit_of_measure when none chosen", () => {
    expect(
      buildItemPayload({ name: " Gauze ", defaultUom: "", tracksExpiration: true }),
    ).toEqual({ name: "Gauze", tracks_expiration: true });
  });

  it("includes default_unit_of_measure when chosen", () => {
    expect(
      buildItemPayload({ name: "Gauze", defaultUom: "uom-1", tracksExpiration: false }),
    ).toEqual({ name: "Gauze", tracks_expiration: false, default_unit_of_measure: "uom-1" });
  });
});
