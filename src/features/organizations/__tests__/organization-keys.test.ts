import { organizationKeys } from "../queries";

describe("organizationKeys.titles", () => {
  it("defaults to an empty search term", () => {
    expect(organizationKeys.titles("org-1")).toEqual([
      "organizations",
      "titles",
      "org-1",
      "",
    ]);
  });

  it("includes the search term so each term caches independently", () => {
    expect(organizationKeys.titles("org-1", "emt")).not.toEqual(
      organizationKeys.titles("org-1", "para"),
    );
  });

  it("shares a prefix across search terms so one invalidation clears them all", () => {
    const prefix = ["organizations", "titles", "org-1"];
    expect(organizationKeys.titles("org-1", "emt").slice(0, 3)).toEqual(prefix);
    expect(organizationKeys.titles("org-1").slice(0, 3)).toEqual(prefix);
  });
});
