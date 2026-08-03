import { findMyMembership, sameTitleSet, titleIdsOf } from "../membership";
import type { Membership } from "../types";

function membership(
  userId: string,
  titles: { id: string; name: string }[],
): Membership {
  return {
    id: `membership-${userId}`,
    user: {
      id: userId,
      email: `${userId}@example.com`,
      first_name: "Test",
      last_name: "User",
    },
    role: "member",
    titles,
    created_at: "2026-08-02T00:00:00Z",
  };
}

const emt = { id: "title-emt", name: "EMT" };
const medic = { id: "title-medic", name: "Paramedic" };

describe("findMyMembership", () => {
  it("returns the membership whose user id matches", () => {
    const mine = membership("user-1", [emt]);
    const theirs = membership("user-2", [medic]);
    expect(findMyMembership([theirs, mine], "user-1")).toBe(mine);
  });

  it("returns undefined when no membership matches", () => {
    expect(
      findMyMembership([membership("user-2", [])], "user-1"),
    ).toBeUndefined();
  });

  it("returns undefined without a user id", () => {
    expect(
      findMyMembership([membership("user-1", [])], undefined),
    ).toBeUndefined();
  });

  it("returns undefined for a missing or empty list", () => {
    expect(findMyMembership(undefined, "user-1")).toBeUndefined();
    expect(findMyMembership([], "user-1")).toBeUndefined();
  });
});

describe("titleIdsOf", () => {
  it("maps the held titles to their ids", () => {
    expect(titleIdsOf(membership("user-1", [emt, medic]))).toEqual([
      "title-emt",
      "title-medic",
    ]);
  });

  it("returns an empty array for a missing membership", () => {
    expect(titleIdsOf(undefined)).toEqual([]);
  });
});

describe("sameTitleSet", () => {
  it("ignores order", () => {
    expect(sameTitleSet(["a", "b"], ["b", "a"])).toBe(true);
  });

  it("is false when the sets differ", () => {
    expect(sameTitleSet(["a"], ["a", "b"])).toBe(false);
    expect(sameTitleSet(["a"], ["b"])).toBe(false);
  });

  it("treats two empty sets as equal", () => {
    expect(sameTitleSet([], [])).toBe(true);
  });
});
