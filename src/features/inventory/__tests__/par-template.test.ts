import {
  buildParLinePayload,
  diffParLines,
  formatQuantity,
  resolveParWrite,
  stepQuantity,
} from "../par-template";

describe("formatQuantity", () => {
  it("strips trailing decimal zeros from DRF decimal strings", () => {
    expect(formatQuantity("10.00")).toBe("10");
    expect(formatQuantity("2.50")).toBe("2.5");
    expect(formatQuantity("0.00")).toBe("0");
  });

  it("treats null/empty as zero", () => {
    expect(formatQuantity(null)).toBe("0");
    expect(formatQuantity("")).toBe("0");
  });
});

describe("stepQuantity", () => {
  it("adds the delta", () => {
    expect(stepQuantity("10", 1)).toBe("11");
    expect(stepQuantity("2.5", 1)).toBe("3.5");
  });

  it("never goes below zero", () => {
    expect(stepQuantity("0", -1)).toBe("0");
    expect(stepQuantity("1", -1)).toBe("0");
  });

  it("treats a non-numeric current value as zero", () => {
    expect(stepQuantity("", 1)).toBe("1");
  });

  it("clamps to an upper bound (MIN can't exceed PAR)", () => {
    expect(stepQuantity("3", 1, { max: 3 })).toBe("3");
    expect(stepQuantity("2", 1, { max: 3 })).toBe("3");
  });

  it("clamps to a lower bound (PAR can't drop below MIN)", () => {
    expect(stepQuantity("3", -1, { min: 3 })).toBe("3");
    expect(stepQuantity("4", -1, { min: 3 })).toBe("3");
  });

  it("ignores non-finite bounds and still floors at zero", () => {
    expect(stepQuantity("0", -1, { min: NaN })).toBe("0");
    expect(stepQuantity("5", 1, { max: NaN })).toBe("6");
  });
});

describe("diffParLines", () => {
  const lines = [
    { id: "a", par_quantity: "10.00", min_quantity: "4.00" },
    { id: "b", par_quantity: "8.00", min_quantity: null },
  ];

  it("returns nothing when edits match the server (ignoring decimal formatting)", () => {
    const edits = {
      a: { par: "10", min: "4" },
      b: { par: "8", min: "0" },
    };
    expect(diffParLines(lines, edits)).toEqual([]);
  });

  it("emits only the changed fields of changed lines", () => {
    const edits = {
      a: { par: "12", min: "4" }, // par changed
      b: { par: "8", min: "2" }, // min changed (from null→2)
    };
    expect(diffParLines(lines, edits)).toEqual([
      { lineId: "a", payload: { par_quantity: "12" } },
      { lineId: "b", payload: { min_quantity: "2" } },
    ]);
  });

  it("skips lines that have no working edit", () => {
    expect(diffParLines(lines, { a: { par: "10", min: "4" } })).toEqual([]);
  });
});

describe("buildParLinePayload", () => {
  const base = {
    item: "item-1",
    unitOfMeasure: "uom-1",
    par: " 10 ",
    min: " 4 ",
  };

  // scope_unit is derived server-side from the unit-scoped endpoint URL, so it
  // is not part of the request body.
  it("maps form fields to the request, trimming quantities", () => {
    expect(buildParLinePayload(base)).toEqual({
      item: "item-1",
      unit_of_measure: "uom-1",
      par_quantity: "10",
      min_quantity: "4",
    });
  });

  it("sends null min_quantity when the min field is blank", () => {
    expect(buildParLinePayload({ ...base, min: "  " })).toEqual({
      item: "item-1",
      unit_of_measure: "uom-1",
      par_quantity: "10",
      min_quantity: null,
    });
  });
});

describe("resolveParWrite", () => {
  const base = {
    item: "item-1",
    unitOfMeasure: "uom-1",
    par: "",
    min: "",
    existingLine: null,
  };

  const line = {
    id: "line-1",
    par_quantity: "10.00",
    min_quantity: "4.00" as string | null,
  };

  it("writes nothing when there is no par and no existing line", () => {
    expect(resolveParWrite(base)).toEqual({ kind: "none" });
  });

  it("creates a line from a par alone", () => {
    expect(resolveParWrite({ ...base, par: " 10 " })).toEqual({
      kind: "create",
      payload: {
        item: "item-1",
        unit_of_measure: "uom-1",
        par_quantity: "10",
        min_quantity: null,
      },
    });
  });

  it("creates a line with both quantities", () => {
    expect(resolveParWrite({ ...base, par: "10", min: "4" })).toEqual({
      kind: "create",
      payload: {
        item: "item-1",
        unit_of_measure: "uom-1",
        par_quantity: "10",
        min_quantity: "4",
      },
    });
  });

  it("writes nothing when prefilled values are untouched", () => {
    expect(
      resolveParWrite({ ...base, par: "10", min: "4", existingLine: line }),
    ).toEqual({ kind: "none" });
  });

  it("sends only the changed par", () => {
    expect(
      resolveParWrite({ ...base, par: "12", min: "4", existingLine: line }),
    ).toEqual({
      kind: "update",
      lineId: "line-1",
      payload: { par_quantity: "12" },
    });
  });

  it("sends only the changed min", () => {
    expect(
      resolveParWrite({ ...base, par: "10", min: "6", existingLine: line }),
    ).toEqual({
      kind: "update",
      lineId: "line-1",
      payload: { min_quantity: "6" },
    });
  });

  it("clears the min when the field is blanked", () => {
    expect(
      resolveParWrite({ ...base, par: "10", min: "", existingLine: line }),
    ).toEqual({
      kind: "update",
      lineId: "line-1",
      payload: { min_quantity: null },
    });
  });

  it("does not clear a min that was already null", () => {
    expect(
      resolveParWrite({
        ...base,
        par: "10",
        min: "",
        existingLine: { ...line, min_quantity: null },
      }),
    ).toEqual({ kind: "none" });
  });

  it("sets a min on a line that had none", () => {
    expect(
      resolveParWrite({
        ...base,
        par: "10",
        min: "4",
        existingLine: { ...line, min_quantity: null },
      }),
    ).toEqual({
      kind: "update",
      lineId: "line-1",
      payload: { min_quantity: "4" },
    });
  });

  it("treats a blank par on an existing line as no par change", () => {
    // The schema blocks this before submit; the helper stays defensive rather
    // than inventing a par or deleting the line.
    expect(
      resolveParWrite({ ...base, par: "", min: "4", existingLine: line }),
    ).toEqual({ kind: "none" });
  });
});
