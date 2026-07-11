import {
  describeAdjustment,
  findOverviewItem,
  getOnHandStatus,
} from "../item-detail";
import type { OverviewItem, StockAdjustment } from "../types";

function makeItem(over: Partial<OverviewItem> & { id: string }): OverviewItem {
  return {
    name: "Item",
    sku: "",
    description: "",
    tracks_expiration: false,
    on_hand: "0",
    par: null,
    min: null,
    unit_of_measure: null,
    nearest_expiration: null,
    last_counted_at: null,
    below_min: false,
    below_par: false,
    children: [],
    ...over,
  };
}

function makeAdjustment(over: Partial<StockAdjustment>): StockAdjustment {
  return {
    id: "a1",
    item: "i1",
    unit_of_measure: "u1",
    adjustment_type: "remove",
    quantity: "1",
    expiration_date: null,
    lot_number: "",
    reason: "",
    created_by: null,
    created_at: "2026-06-26T12:00:00Z",
    updated_at: "2026-06-26T12:00:00Z",
    ...over,
  };
}

describe("findOverviewItem", () => {
  it("finds a top-level item by id", () => {
    const items = [makeItem({ id: "a" }), makeItem({ id: "b" })];
    expect(findOverviewItem(items, "b")?.id).toBe("b");
  });

  it("finds a nested sub-item inside a kit's children", () => {
    const items = [
      makeItem({
        id: "kit",
        children: [makeItem({ id: "child" })],
      }),
    ];
    expect(findOverviewItem(items, "child")?.id).toBe("child");
  });

  it("returns null when the id is absent", () => {
    expect(findOverviewItem([makeItem({ id: "a" })], "missing")).toBeNull();
  });
});

describe("getOnHandStatus", () => {
  it("reports below-min as an error with the par shortfall", () => {
    const s = getOnHandStatus(
      makeItem({ id: "x", on_hand: "2", par: "10", below_min: true }),
    );
    expect(s.tone).toBe("error");
    expect(s.label).toBe("8 below par — restock now");
    expect(s.progress).toBeCloseTo(0.2);
  });

  it("reports below-par as a warning recommending restock", () => {
    const s = getOnHandStatus(
      makeItem({ id: "x", on_hand: "2", par: "10", below_par: true }),
    );
    expect(s.tone).toBe("warning");
    expect(s.label).toBe("8 below par — restock recommended");
  });

  it("reports at/above par as success", () => {
    const s = getOnHandStatus(makeItem({ id: "x", on_hand: "10", par: "10" }));
    expect(s.tone).toBe("success");
    expect(s.label).toBe("At par");
    expect(s.progress).toBe(1);
  });

  it("clamps progress to 1 when over-stocked", () => {
    const s = getOnHandStatus(makeItem({ id: "x", on_hand: "20", par: "10" }));
    expect(s.progress).toBe(1);
  });

  it("has no bar and a calm label when there is no par", () => {
    const s = getOnHandStatus(makeItem({ id: "x", on_hand: "3", par: null }));
    expect(s.tone).toBe("muted");
    expect(s.label).toBe("No par set");
    expect(s.progress).toBeNull();
  });
});

describe("describeAdjustment", () => {
  it("labels a removal without an author", () => {
    const line = describeAdjustment(
      makeAdjustment({ adjustment_type: "remove", quantity: "2" }),
    );
    expect(line.title).toBe("Used 2");
    expect(line.direction).toBe("remove");
  });

  it("labels an addition with a signed quantity", () => {
    const line = describeAdjustment(
      makeAdjustment({ adjustment_type: "add", quantity: "50" }),
    );
    expect(line.title).toBe("Added +50");
    expect(line.direction).toBe("add");
  });

  it("includes the author name when the backend expands it", () => {
    const line = describeAdjustment(
      makeAdjustment({
        adjustment_type: "remove",
        quantity: "2",
        reason: "Cardiac call",
        created_by_detail: { id: "u1", name: "Maya Chen" },
      }),
    );
    expect(line.title).toBe("Maya Chen used 2");
    expect(line.subtitle).toBe("Cardiac call · Jun 26, 2026");
  });

  it("omits an empty reason from the subtitle", () => {
    const line = describeAdjustment(makeAdjustment({ reason: "" }));
    expect(line.subtitle).toBe("Jun 26, 2026");
  });
});
