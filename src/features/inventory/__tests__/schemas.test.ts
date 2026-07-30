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
  par: "",
  min: "",
  hasExistingPar: false,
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

  it("accepts an add with no par or min", () => {
    expect(stockAdjustmentSchema.safeParse(base).success).toBe(true);
  });

  it("accepts an add with both par and min", () => {
    const result = stockAdjustmentSchema.safeParse({
      ...base,
      par: "10",
      min: "4",
    });
    expect(result.success).toBe(true);
  });

  it("accepts a par with no min", () => {
    expect(
      stockAdjustmentSchema.safeParse({ ...base, par: "10" }).success,
    ).toBe(true);
  });

  it("requires a par when a min is entered", () => {
    const result = stockAdjustmentSchema.safeParse({ ...base, min: "4" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].path).toEqual(["par"]);
      expect(result.error.issues[0].message).toBe("Enter a target quantity");
    }
  });

  it("requires a par when the item already has a par line here", () => {
    const result = stockAdjustmentSchema.safeParse({
      ...base,
      hasExistingPar: true,
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].path).toEqual(["par"]);
    }
  });

  it("rejects a min above the par", () => {
    const result = stockAdjustmentSchema.safeParse({
      ...base,
      par: "5",
      min: "6",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].path).toEqual(["min"]);
      expect(result.error.issues[0].message).toBe(
        "Cannot exceed the target quantity",
      );
    }
  });

  it("accepts a min equal to the par", () => {
    expect(
      stockAdjustmentSchema.safeParse({ ...base, par: "5", min: "5" }).success,
    ).toBe(true);
  });

  it.each(["-1", "abc"])("rejects par %p", (par) => {
    expect(stockAdjustmentSchema.safeParse({ ...base, par }).success).toBe(false);
  });

  it.each(["-1", "abc"])("rejects min %p", (min) => {
    expect(
      stockAdjustmentSchema.safeParse({ ...base, par: "10", min }).success,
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
