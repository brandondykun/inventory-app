import { buildUpdateItemPayload } from "../item-payload";
import type { EditItemInput } from "../schemas";

const base: EditItemInput = {
  name: "Gauze 4x4",
  sku: "",
  description: "",
  defaultUom: "",
  tracksExpiration: false,
  expirationWarningDays: "",
};

describe("buildUpdateItemPayload", () => {
  it("maps a cleared form to null defaults", () => {
    expect(buildUpdateItemPayload(base)).toEqual({
      name: "Gauze 4x4",
      sku: "",
      description: "",
      default_unit_of_measure: null,
      tracks_expiration: false,
      expiration_warning_days: null,
    });
  });

  it("passes through a chosen default unit and warning days", () => {
    const payload = buildUpdateItemPayload({
      ...base,
      defaultUom: "uom-1",
      tracksExpiration: true,
      expirationWarningDays: "30",
    });
    expect(payload.default_unit_of_measure).toBe("uom-1");
    expect(payload.tracks_expiration).toBe(true);
    expect(payload.expiration_warning_days).toBe(30);
  });

  it("trims name, sku, and description", () => {
    const payload = buildUpdateItemPayload({
      ...base,
      name: "  Tape  ",
      sku: "  TP-1  ",
      description: "  sticky  ",
    });
    expect(payload.name).toBe("Tape");
    expect(payload.sku).toBe("TP-1");
    expect(payload.description).toBe("sticky");
  });
});
