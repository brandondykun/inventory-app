# My Titles (self-assign) — Design

**Date:** 2026-08-02
**Route:** `src/app/(protected)/(tab2)/my-titles.tsx` (new)
**Entry point:** a new membership card on the Organization screen, directly
below the alerts summary card

## Goal

Show the signed-in user, on the Organization dashboard, who they are **in this
organization**: initials avatar, full name, email, and the titles they hold
here. Tapping the card opens a screen where they assign titles to themselves —
selecting from the titles the org already defines.

This is self-service assignment only. The screen must expose **no** way to
create, rename, or delete an org title; that stays in the admin-only Titles
manager (`/titles`, shipped 2026-08-01).

A title remains purely descriptive: it carries **no permissions** and is
unrelated to `Membership.role`.

## What already exists (reused, not rebuilt)

- `useTitlesQuery(orgId, search)` + `organizationKeys.titles` — the org's title
  list, readable by any member. Same query the Titles manager uses.
- `InitialsAvatar` (`src/features/profile/components/InitialsAvatar.tsx`) and the
  card shell from `ProfileCard`.
- `StatusBadge` with `tone="muted"` and `icon={TitleIcon}` — renders exactly the
  muted pill the card needs; no new badge component.
- List-screen machinery: `FlashList` + `StickySearchBar` +
  `useSearchBarScrollFade` + `usePullToRefresh`, as in `TitlesManagerScreen`.
- In-place two-step confirm inside a `BottomSheet` (`EditTitleSheet`) — the
  web-safe confirm pattern; the app does not use `Alert.alert`.
- `getErrorMessage` (`src/lib/api-error.ts`) and the micro success toast
  (`useToast`).
- `useAuth().user` — `id`, `full_name`, `email` for the card's identity lines.

## Backend endpoints (verified in `../api`, no backend work needed)

Base: `/api/organizations/{org_id}/` (trailing slashes required).

- **List members** `GET …/members/` → paginated `Membership`
  (`{ id, user: { id, email, first_name, last_name }, role, titles: [{ id, name }],
  created_at }`). Permission: `IsOrgMember` — any member. DRF default page size
  25, max 100. **No per-user filter and no `/members/me/` endpoint exists.**
- **Replace a member's titles** `PUT …/members/{user_id}/titles/` with
  `{ titles: [<title_id>, …] }` → 200 `Membership`. Permission:
  `IsOrgAdminOrSelf` — the backend explicitly allows a member to edit **their
  own** titles, because titles carry no permissions.
- **List titles** `GET …/titles/` — already wired in the app.

The PUT **replaces** the whole set; there is no add/remove delta endpoint. Every
save therefore sends the complete final list of title ids.

Error cases the UI must surface:

- **400** — an unknown or foreign title id (e.g. an admin deleted a title while
  the screen was open). The serializer scopes its queryset to the org.
- **403** — cannot occur for self-assignment, but is surfaced generically by
  `getErrorMessage` if it ever does.

## Decisions

1. **Read "my membership" by scanning the members list.** No `/members/me/`
   endpoint exists, and the backend is out of scope for this change. `fetchMembers`
   requests `page_size=100` — a single page, the same shape and caveat already
   documented on `fetchTitles`. An org with more than 100 members would need real
   paging; that is a known, documented limitation, not an oversight. The members
   API layer is also the foundation the "Team members — coming soon" screen will
   need.

2. **Staged selection with an explicit Save**, not save-per-tap. The API
   replaces the whole set, so a tap-to-save design would fire overlapping PUTs
   during fast tapping and would have to roll a row back after the user already
   saw it flip. Staging is predictable and sends exactly one request.

3. **Wrapping title pills on the card**, not a comma-joined line. Titles are
   scannable at a glance and the pill styling already exists.

4. **The card paints identity immediately.** Name and email come from
   `useAuth()`, which is already in memory; only the pills wait on the members
   query. The card owns its own inline loading/error states so a slow or failing
   members request never blocks the Organization screen — the same contract
   `AlertsSummaryCard` has.

5. **Assigning a title is usage-neutral**, so the save mutation invalidates the
   members key only. It must **not** invalidate the subscription: no title is
   created or destroyed, and an unnecessary invalidation would refetch plan usage
   on every save.

6. **Search hides rows, never selections.** The search field filters via the
   server-side `search` param, so a selected title that does not match the
   current term is off-screen but stays selected. The "N selected" count keeps
   that honest, and Save always sends the full set.

## Data layer — `src/features/organizations/`

**`types.ts`** — add:

```ts
/** A membership's stored role. No "owner": ownership is an FK on the
 *  organization, not a membership row — see `OrgRole`. */
export type MembershipRole = "admin" | "member";

/** Compact user representation embedded in member payloads. */
export interface MemberUser {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
}

/** One user's membership in an organization, with the titles they hold. */
export interface Membership {
  id: string;
  user: MemberUser;
  role: MembershipRole;
  titles: MemberTitle[];
  created_at: string;
}

/** Body for `PUT …/members/<user_id>/titles/` — a full replacement set. */
export interface AssignMemberTitlesRequest {
  titles: string[];
}
```

**`api.ts`** — two functions:

- `fetchMembers(orgId): Promise<Paginated<Membership>>` — `page_size: 100`, with
  the one-page caveat documented in a comment, mirroring `fetchTitles`.
- `updateMemberTitles(orgId, userId, payload): Promise<Membership>` — the PUT.

**`membership.ts`** (new pure module, alongside `active-organization.ts` and
`plan-usage.ts`):

- `findMyMembership(results, userId)` — returns the membership whose
  `user.id === userId`, or `undefined` when either input is missing.
- `titleIdsOf(membership)` — the membership's title ids.
- `sameTitleSet(a, b)` — order-independent set equality, used for the dirty check.

**`queries.ts`**:

- `organizationKeys.members(orgId)`.
- `useMembersQuery(orgId)` — idle until `orgId` resolves, like the other org
  queries.
- `useMyMembershipQuery(orgId)` — layers `findMyMembership(…, useAuth().user?.id)`
  over that same cache entry. One request, one cache key.

**`mutations.ts`**:

- `useUpdateMyTitlesMutation(orgId, userId)` — `mutationFn` calls
  `updateMemberTitles`; `onSuccess` invalidates `organizationKeys.members(orgId)`
  and nothing else (see decision 5).

## `components/MyMembershipCard.tsx`

A `Pressable` card using the `ProfileCard` shell
(`rounded-brand-card border border-border bg-card p-4`), composed of:

- `InitialsAvatar` fed from the auth user's first/last name and email.
- `full_name` (`variant="title"`) and `email` (`variant="bodySmall" tone="muted"`).
- A trailing `ChevronRight` in `colors.primary`, matching `CurrentPlanCard`.
- Below the identity row, a wrapping row of `StatusBadge tone="muted"
  icon={TitleIcon}` pills, one per held title.

States:

- **Pending** — pills row omitted; identity still renders.
- **Error** — a muted "Couldn't load your titles" line in place of the pills. The
  card stays tappable.
- **No titles held** — muted "No titles yet — tap to add".

Props: `onPress`. The card reads its own data through `useMyMembershipQuery`, so
the Organization screen stays a layout.

## `screens/MyTitlesScreen.tsx` + route `src/app/(protected)/(tab2)/my-titles.tsx`

Header title **"My titles"**.

- `StickySearchBar` (placeholder "Search titles") over a `FlashList` of
  `useTitlesQuery(orgId, debounced)` — the 250 ms debounce and
  `maintainVisibleContentPosition={{ disabled: true }}` carried over from
  `TitlesManagerScreen`.
- Each row: the title name, plus a trailing `Check` in `colors.primary` when
  selected. Rows are `Pressable` with `accessibilityRole="checkbox"` and
  `accessibilityState={{ checked }}`.
- List header: "N selected".
- **No** add button, no edit affordance, no delete — this screen never mutates
  the org's title set.

Selection state: a local `Set<string>` seeded once from the membership's titles,
ref-guarded so a background refetch cannot clobber edits in progress.

`headerRight`: a **Save** action rendered only when the selection is dirty
(`!sameTitleSet(selected, membershipTitleIds)`), swapping to an
`ActivityIndicator` while the PUT is in flight. On success: micro "Saved" toast,
then `router.back()`. On failure: an error toast with `getErrorMessage`, and the
selection is preserved so the user can retry.

`headerLeft`: a custom back button. When the selection is dirty it presents a
small "Discard changes?" bottom sheet (Cancel / Discard) instead of popping;
when clean it pops immediately.

Empty / error states for the list:

- Loading → centered `ActivityIndicator`.
- Error → `getErrorMessage` + a "Try again" button.
- No search matches → "No titles match your search."
- Org defines no titles at all → `TitleIcon` + "No titles in this organization
  yet." with a muted second line noting that an admin adds titles in the Titles
  manager. **No create button.**

## `screens/OrganizationScreen.tsx`

Insert between `AlertsSummaryCard` and `CurrentPlanCard`:

```tsx
<MyMembershipCard onPress={() => router.push("/my-titles")} />
```

The screen's existing loading/error gate is unchanged — the card owns its inline
states, as the alerts card already does.

## Testing

Following the repo convention that `__tests__` covers pure modules only:

- `__tests__/membership.test.ts` — `findMyMembership` (match, no match, missing
  user id, empty list), `titleIdsOf`, and `sameTitleSet` (equal sets in different
  orders, differing sizes, empty vs. empty).
- `__tests__/organization-keys.test.ts` — extend with the new `members` key.

Manual verification: assign and remove titles, confirm the Organization card
reflects the change on return, confirm the discard prompt fires only when dirty,
and confirm the screen renders on web.

## Out of scope

- Any backend change, including a `/members/me/` endpoint.
- Assigning titles to *other* members (admin capability; belongs to the future
  Team members screen).
- Creating, renaming, or deleting org titles.
- Paging past 100 members or 100 titles.
