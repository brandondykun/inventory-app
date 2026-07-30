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
    par: "",
    min: "",
    hasExistingPar: false,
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

import {
  buildLotAdjustmentPayload,
  sortLotsByExpiration,
  lotAdjustmentError,
} from "../adjustment-payload";
import type { StockLot } from "../types";

const lot = (over: Partial<StockLot> = {}): StockLot => ({
  id: "lot-1",
  item: "item-1",
  quantity: "10",
  unit_of_measure: "uom-lot",
  expiration_date: "2026-09-01",
  lot_number: "ABC",
  created_at: "",
  updated_at: "",
  ...over,
});

describe("buildLotAdjustmentPayload", () => {
  it("use mode targets the selected lot with a remove", () => {
    expect(
      buildLotAdjustmentPayload({
        mode: "use",
        item: "item-1",
        quantity: " 2 ",
        lot: lot(),
      }),
    ).toEqual({
      item: "item-1",
      adjustment_type: "remove",
      quantity: "2",
      unit_of_measure: "uom-lot",
      expiration_date: "2026-09-01",
      lot_number: "ABC",
    });
  });

  it("add to an existing lot inherits its date/uom/lot_number", () => {
    expect(
      buildLotAdjustmentPayload({
        mode: "add",
        item: "item-1",
        quantity: "3",
        lot: lot({ lot_number: "" }),
      }),
    ).toEqual({
      item: "item-1",
      adjustment_type: "add",
      quantity: "3",
      unit_of_measure: "uom-lot",
      expiration_date: "2026-09-01",
      lot_number: "",
    });
  });

  it("add to a new lot uses the picked date, item uom, and no lot_number", () => {
    expect(
      buildLotAdjustmentPayload({
        mode: "add",
        item: "item-1",
        quantity: "5",
        lot: null,
        newExpirationDate: new Date(2026, 8, 1),
        itemUnitOfMeasure: "uom-item",
      }),
    ).toEqual({
      item: "item-1",
      adjustment_type: "add",
      quantity: "5",
      unit_of_measure: "uom-item",
      expiration_date: "2026-09-01",
    });
  });

  it("omits unit_of_measure for a new lot when the item has none", () => {
    expect(
      buildLotAdjustmentPayload({
        mode: "add",
        item: "item-1",
        quantity: "5",
        lot: null,
        newExpirationDate: new Date(2026, 8, 1),
        itemUnitOfMeasure: null,
      }),
    ).toEqual({
      item: "item-1",
      adjustment_type: "add",
      quantity: "5",
      expiration_date: "2026-09-01",
    });
  });
});

describe("sortLotsByExpiration", () => {
  it("orders earliest expiration first, nulls last, without mutating input", () => {
    const input = [
      lot({ id: "c", expiration_date: null }),
      lot({ id: "a", expiration_date: "2026-08-01" }),
      lot({ id: "b", expiration_date: "2026-10-01" }),
    ];
    expect(sortLotsByExpiration(input).map((l) => l.id)).toEqual(["a", "b", "c"]);
    expect(input[0].id).toBe("c"); // original array untouched
  });
});

describe("lotAdjustmentError", () => {
  it("rejects a non-positive or non-numeric quantity", () => {
    expect(
      lotAdjustmentError({ mode: "add", quantity: "0", lot: lot(), isNewLot: false }),
    ).toBe("Enter a quantity greater than zero");
    expect(
      lotAdjustmentError({ mode: "add", quantity: "x", lot: lot(), isNewLot: false }),
    ).toBe("Enter a quantity greater than zero");
  });

  it("requires a selected lot when using", () => {
    expect(
      lotAdjustmentError({ mode: "use", quantity: "1", lot: null, isNewLot: false }),
    ).toBe("Select a lot");
  });

  it("requires an expiration date for a new lot", () => {
    expect(
      lotAdjustmentError({
        mode: "add",
        quantity: "1",
        lot: null,
        isNewLot: true,
        newExpirationDate: null,
      }),
    ).toBe("Select an expiration date");
  });

  it("rejects using more than the lot holds", () => {
    expect(
      lotAdjustmentError({ mode: "use", quantity: "20", lot: lot({ quantity: "10" }), isNewLot: false }),
    ).toBe("Only 10 on hand in this lot");
  });

  it("returns null when valid", () => {
    expect(
      lotAdjustmentError({ mode: "use", quantity: "2", lot: lot(), isNewLot: false }),
    ).toBeNull();
    expect(
      lotAdjustmentError({
        mode: "add",
        quantity: "2",
        lot: null,
        isNewLot: true,
        newExpirationDate: new Date(2026, 8, 1),
      }),
    ).toBeNull();
  });
});
