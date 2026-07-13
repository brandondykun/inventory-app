import { getInitials } from "../initials";

describe("getInitials", () => {
  it("takes the first letter of first and last name, upper-cased", () => {
    expect(getInitials("Alex", "Kim")).toBe("AK");
  });

  it("upper-cases lowercase names", () => {
    expect(getInitials("alex", "kim")).toBe("AK");
  });

  it("ignores surrounding whitespace", () => {
    expect(getInitials("  alex ", " kim ")).toBe("AK");
  });

  it("returns a single letter when only the first name is present", () => {
    expect(getInitials("Alex", "")).toBe("A");
    expect(getInitials("Alex", null)).toBe("A");
  });

  it("falls back to the email's first letter when there is no name", () => {
    expect(getInitials("", "", "alex@example.com")).toBe("A");
    expect(getInitials(null, null, "alex@example.com")).toBe("A");
  });

  it("returns '?' when there is nothing to derive from", () => {
    expect(getInitials("", "", "")).toBe("?");
    expect(getInitials(undefined, undefined, undefined)).toBe("?");
  });
});
