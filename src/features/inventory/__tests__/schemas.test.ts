import {
  stockAdjustmentSchema,
  createItemSchema,
  createUomSchema,
  editItemSchema,
} from "../schemas";

const base = {
  item: "item-1",
  quantity: "12",
  unitOfMeasure: "uom-1",
  tracksExpiration: false,
  expirationDate: null as Date | null,
};

describe("stockAdjustmentSchema", () => {
  it("accepts a valid non-expiration add", () => {
    expect(stockAdjustmentSchema.safeParse(base).success).toBe(true);
  });

  it("requires an expiration date when the item tracks expiration", () => {
    const result = stockAdjustmentSchema.safeParse({
      ...base,
      tracksExpiration: true,
      expirationDate: null,
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].path).toEqual(["expirationDate"]);
    }
  });

  it("accepts an expiration-tracked add with a date", () => {
    const result = stockAdjustmentSchema.safeParse({
      ...base,
      tracksExpiration: true,
      expirationDate: new Date(2026, 5, 1),
    });
    expect(result.success).toBe(true);
  });

  it.each(["0", "-1", "abc", ""])("rejects quantity %p", (quantity) => {
    expect(stockAdjustmentSchema.safeParse({ ...base, quantity }).success).toBe(
      false,
    );
  });

  it("rejects a missing item", () => {
    expect(
      stockAdjustmentSchema.safeParse({ ...base, item: "" }).success,
    ).toBe(false);
  });
});

describe("createItemSchema", () => {
  it("accepts a name-only item", () => {
    expect(
      createItemSchema.safeParse({
        name: "Gauze 4x4",
        defaultUom: "",
        tracksExpiration: false,
      }).success,
    ).toBe(true);
  });

  it("rejects an empty name", () => {
    expect(
      createItemSchema.safeParse({
        name: "  ",
        defaultUom: "",
        tracksExpiration: false,
      }).success,
    ).toBe(false);
  });
});

describe("createUomSchema", () => {
  it("accepts a name with optional abbreviation", () => {
    expect(createUomSchema.safeParse({ name: "Each", abbreviation: "ea" }).success).toBe(true);
    expect(createUomSchema.safeParse({ name: "Box" }).success).toBe(true);
  });

  it("rejects an empty name", () => {
    expect(createUomSchema.safeParse({ name: "" }).success).toBe(false);
  });
});

const editBase = {
  name: "Gauze 4x4",
  sku: "",
  description: "",
  defaultUom: "",
  tracksExpiration: false,
  expirationWarningDays: "",
};

describe("editItemSchema", () => {
  it("accepts a minimal valid item (name only)", () => {
    expect(editItemSchema.safeParse(editBase).success).toBe(true);
  });

  it("requires a non-empty name", () => {
    const result = editItemSchema.safeParse({ ...editBase, name: "  " });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].path).toEqual(["name"]);
    }
  });

  it("accepts a blank expiration warning (falls back to the org default)", () => {
    const result = editItemSchema.safeParse({
      ...editBase,
      tracksExpiration: true,
      expirationWarningDays: "",
    });
    expect(result.success).toBe(true);
  });

  it("rejects a negative or non-integer expiration warning", () => {
    expect(
      editItemSchema.safeParse({ ...editBase, expirationWarningDays: "-1" })
        .success,
    ).toBe(false);
    expect(
      editItemSchema.safeParse({ ...editBase, expirationWarningDays: "3.5" })
        .success,
    ).toBe(false);
  });

  it("accepts a non-negative integer expiration warning", () => {
    expect(
      editItemSchema.safeParse({ ...editBase, expirationWarningDays: "30" })
        .success,
    ).toBe(true);
  });
});
