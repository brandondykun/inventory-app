import { titleSchema } from "../schemas";

describe("titleSchema", () => {
  it("accepts a name and trims surrounding whitespace", () => {
    const result = titleSchema.safeParse({ name: "  EMT  " });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.name).toBe("EMT");
  });

  it("rejects a blank name with a usable message", () => {
    const result = titleSchema.safeParse({ name: "   " });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toBe("Name is required");
    }
  });

  it("rejects a name past the model's 100-char limit", () => {
    expect(titleSchema.safeParse({ name: "a".repeat(100) }).success).toBe(true);
    expect(titleSchema.safeParse({ name: "a".repeat(101) }).success).toBe(false);
  });
});
