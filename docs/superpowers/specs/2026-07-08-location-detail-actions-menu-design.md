# Location detail: actions menu + par-template placeholder

Date: 2026-07-08

## Goal

On `LocationDetailScreen`, make the primary actions easier to reach and
consolidate creation actions behind a header menu:

1. Keep an "Add an item" button always reachable at the top of the list, not
   buried in a footer that scrolls off-screen for long lists.
2. Replace the top-right `+` (create subdivision) with an overflow menu button
   that opens a bottom sheet offering all three creation actions.
3. Add a placeholder "Create a par template" flow scoped to the current
   unit/sub-unit.

## Changes

### 1. Header overflow menu

- Replace the `headerRight` `Plus` button with a `MoreVertical` (⋮) button.
- Pressing it presents a bottom sheet via the existing
  `BottomSheet` wrapper (`src/components/ui/BottomSheet.tsx`), driven by a
  `useRef<BottomSheetRef>`.

### 2. `LocationActionsSheet` component

New component at `src/features/inventory/components/LocationActionsSheet.tsx`.
Renders three tappable icon menu rows (styled like the empty-state
"Add a sub-unit" row: soft square icon + label + one-line description). Each row
dismisses the sheet, then invokes its callback:

| Row | Icon | Action |
| --- | --- | --- |
| Add an item | `Plus` | navigate to add-items |
| Add a sub-unit | `FolderPlus` | navigate to create-subdivision |
| Create a par template | `ListChecks` | navigate to create-par-template |

Props: `onAddItems`, `onCreateSubdivision`, `onCreateParTemplate`, plus the
`ref` for imperative present/dismiss. The screen owns navigation; the sheet only
dismisses then calls back.

### 3. "Add an item" moves above the list

- Remove the `ListFooterComponent` "Add an item" button.
- Add a full-width secondary "Add an item" button to `ListHeaderComponent`,
  directly under `LocationDetailHeader`.
- The empty-state branch is unchanged — it already has its own add button.

### 4. Create par template placeholder screen

- New screen `CreateParTemplateScreen` in
  `src/features/inventory/screens/CreateParTemplateScreen.tsx`. Reads
  `id` (unit id) and `name` from `useLocalSearchParams`. Placeholder content: an
  icon, a heading, and a "coming soon" message scoped to the unit `name`. No
  real form.
- Route file `src/app/(protected)/(tab1)/locations/create-par-template.tsx`
  re-exporting the screen as default.
- Register in `src/app/(protected)/(tab1)/_layout.tsx` Stack with title
  "Create par template".
- Navigation params: `{ id, name }`, mirroring the existing add-items nav.

### 5. Empty-state consistency

The empty-state "Set up par template" button currently fires a "Coming soon"
toast. Point it at the new `create-par-template` screen instead, so both entry
points behave the same. Removes the now-unused `comingSoon` toast helper if it
has no other callers.

## Out of scope

- Any real par-template data model, form, or persistence.
- Changes to add-items / create-subdivision screens themselves.
