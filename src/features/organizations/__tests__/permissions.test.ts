import {
  canEditOrganizationSettings,
  canManageMembers,
  canManageTitles,
  canTransferOwnership,
  roleAtLeast,
} from "../permissions";
import type { OrgRole } from "../types";

describe("roleAtLeast", () => {
  const cases: [OrgRole, OrgRole, boolean][] = [
    ["owner", "owner", true],
    ["owner", "admin", true],
    ["owner", "member", true],
    ["admin", "owner", false],
    ["admin", "admin", true],
    ["admin", "member", true],
    ["member", "owner", false],
    ["member", "admin", false],
    ["member", "member", true],
  ];
  it.each(cases)("%s meets %s -> %s", (role, min, expected) => {
    expect(roleAtLeast(role, min)).toBe(expected);
  });

  it("denies when the role isn't loaded yet", () => {
    expect(roleAtLeast(undefined, "member")).toBe(false);
    expect(roleAtLeast(undefined, "admin")).toBe(false);
  });

  it("denies an unrecognized role rather than ranking it", () => {
    // The API could grow a role this build doesn't know; treat it as
    // least-privileged instead of letting `undefined` rank comparisons through.
    expect(roleAtLeast("superuser" as OrgRole, "member")).toBe(false);
    expect(roleAtLeast("superuser" as OrgRole, "admin")).toBe(false);
  });

  it("ignores inherited object properties", () => {
    expect(roleAtLeast("toString" as OrgRole, "member")).toBe(false);
  });
});

describe("capability checks", () => {
  it("allows admin and owner to manage members, settings, and titles", () => {
    for (const role of ["admin", "owner"] as const) {
      expect(canManageMembers(role)).toBe(true);
      expect(canEditOrganizationSettings(role)).toBe(true);
      expect(canManageTitles(role)).toBe(true);
    }
  });

  it("denies a plain member the admin capabilities", () => {
    expect(canManageMembers("member")).toBe(false);
    expect(canEditOrganizationSettings("member")).toBe(false);
    expect(canManageTitles("member")).toBe(false);
  });

  it("reserves transferring ownership to the owner", () => {
    expect(canTransferOwnership("owner")).toBe(true);
    expect(canTransferOwnership("admin")).toBe(false);
    expect(canTransferOwnership("member")).toBe(false);
  });

  it("denies everything while the role is unknown", () => {
    expect(canManageMembers(undefined)).toBe(false);
    expect(canEditOrganizationSettings(undefined)).toBe(false);
    expect(canManageTitles(undefined)).toBe(false);
    expect(canTransferOwnership(undefined)).toBe(false);
  });
});
