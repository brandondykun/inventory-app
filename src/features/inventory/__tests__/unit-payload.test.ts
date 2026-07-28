import type { UnitFormInput } from "../schemas";
import { buildUpdateUnitPayload } from "../unit-payload";

const base: UnitFormInput = {
  unitType: "type-1",
  name: "Ambulance 12",
  description: "",
};

describe("buildUpdateUnitPayload", () => {
  it("maps form fields onto the wire names", () => {
    expect(buildUpdateUnitPayload({ ...base, description: "Bay 3" })).toEqual({
      name: "Ambulance 12",
      unit_type: "type-1",
      description: "Bay 3",
    });
  });

  it("sends a cleared description as \"\" instead of omitting it", () => {
    const payload = buildUpdateUnitPayload(base);
    expect(payload).toHaveProperty("description", "");
  });

  it("treats an absent description as cleared", () => {
    const payload = buildUpdateUnitPayload({
      unitType: "type-1",
      name: "Rig 4",
    });
    expect(payload.description).toBe("");
  });

  it("trims the name and description", () => {
    const payload = buildUpdateUnitPayload({
      ...base,
      name: "  Rig 4  ",
      description: "  Left cabinet  ",
    });
    expect(payload.name).toBe("Rig 4");
    expect(payload.description).toBe("Left cabinet");
  });
});
