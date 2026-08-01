import { resolveActiveOrganization } from "../active-organization";
import type { Organization } from "../types";

function makeOrg(
  id: string,
  overrides: Partial<Organization> = {},
): Organization {
  return {
    id,
    name: `Org ${id}`,
    description: "",
    owner: "user-1",
    my_role: "member",
    default_expiration_warning_days: 7,
    created_at: "2026-07-01T00:00:00Z",
    updated_at: "2026-07-01T00:00:00Z",
    ...overrides,
  };
}

const orgs = [makeOrg("a"), makeOrg("b"), makeOrg("c")];

describe("resolveActiveOrganization", () => {
  it("returns the persisted selection when it's still in the list", () => {
    expect(resolveActiveOrganization(orgs, "b")?.id).toBe("b");
  });

  it("falls back to the first org when nothing is selected yet", () => {
    expect(resolveActiveOrganization(orgs, null)?.id).toBe("a");
  });

  it("falls back when the selected org is gone (removed from it)", () => {
    // The list is membership-scoped, so an org vanishing IS the removal signal.
    expect(resolveActiveOrganization(orgs, "deleted-org")?.id).toBe("a");
  });

  it("returns undefined while the list is loading", () => {
    expect(resolveActiveOrganization(undefined, "b")).toBeUndefined();
  });

  it("returns undefined when the user belongs to no orgs", () => {
    expect(resolveActiveOrganization([], "b")).toBeUndefined();
  });

  it("carries the role of the org it resolved to, not the first one", () => {
    const roled = [
      makeOrg("a", { my_role: "member" }),
      makeOrg("b", { my_role: "owner" }),
    ];
    expect(resolveActiveOrganization(roled, "b")?.my_role).toBe("owner");
  });
});
