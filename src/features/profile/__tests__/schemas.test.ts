import { editProfileSchema } from "../schemas";

describe("editProfileSchema", () => {
  it("accepts valid first/last names", () => {
    const result = editProfileSchema.safeParse({
      first_name: "Jane",
      last_name: "Doe",
    });
    expect(result.success).toBe(true);
  });

  it("trims surrounding whitespace", () => {
    const result = editProfileSchema.safeParse({
      first_name: "  Jane  ",
      last_name: "  Doe  ",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.first_name).toBe("Jane");
      expect(result.data.last_name).toBe("Doe");
    }
  });

  it("rejects an empty first name", () => {
    const result = editProfileSchema.safeParse({
      first_name: "   ",
      last_name: "Doe",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].path).toEqual(["first_name"]);
    }
  });

  it("rejects a last name longer than 150 chars", () => {
    const result = editProfileSchema.safeParse({
      first_name: "Jane",
      last_name: "a".repeat(151),
    });
    expect(result.success).toBe(false);
  });
});
