# UI Brief — "Add items to a location" (for Claude design)

## Product context
A mobile inventory-tracking app. Users organize physical stock into **locations**
(a room, vehicle, cabinet, bin). This screen lets a user stock a location by adding
items to it. It's opened from an **"Add an item"** button on an empty location.

## Platform
Design **mobile-first** (iOS/Android portrait phone). Clean, modern, calm. Light
and dark modes both matter. Bottom sheets are the app's standard pattern for
pickers and quick create forms.

## Core interaction principle
Users need to add **several items quickly** without clutter. The pattern: add one
item at a time on a single, compact form; after each add the form clears and stays
put so they can immediately enter the next one. A lightweight running list shows
what's been added so far this session. A **Done** action ends the session.

## Screen 1 — Add items (main screen)
A titled screen ("Add items"), with a subtitle naming the location being stocked
(e.g. "to Garage").

Single compact form, top to bottom:
1. **Item** — a tappable field/row reading "Select an item" that opens a picker
   sheet. Once chosen, shows the item name (and a subtle hint if it's expiration-
   tracked).
2. **Quantity + Unit** — a numeric quantity field beside a tappable "unit" field
   (e.g. "each", "box", "bag") that opens a unit picker. The unit is usually
   pre-filled once an item is chosen.
3. **Expiration date** — appears **only** when the chosen item is expiration-tracked.
   A tappable date field ("Select expiration date") that opens a date picker.
   Required when shown.
4. **Primary "Add" button** and a secondary **"Done"** button.

**Running list ("Added this session"):** below the form (or as a stacked section),
a light list of items already added in this visit — each row: item name, quantity +
unit, and expiration date if present. Purely informational (no editing). Starts
empty/hidden and grows as items are added. Consider a small count or subtle success
affirmation when a row is added.

## Screen states to show
- **First run / empty catalog:** the item picker has nothing to choose from. Its
  empty state's primary action is "+ Create item." The main screen should feel
  inviting, not blocked.
- **Mid-session:** form reset and ready, 2–3 items already in the "Added this
  session" list.
- **Expiration-tracked item selected:** the expiration date field is visible and
  emphasized as required.

## Screen 2 — Item picker (bottom sheet)
- A search field at top.
- A scrollable list of existing items (name, plus small secondary line — e.g. a
  SKU or "tracks expiration" tag).
- A persistent **"+ Create item"** action (top or bottom of the sheet) that's the
  hero when the list is empty.
- Selecting an item dismisses the sheet and fills the form.

## Screen 3 — Create item (bottom sheet)
A short create form — only three fields:
- **Name** (required)
- **Default unit** — tappable field opening the unit picker (optional)
- **Tracks expiration** — a toggle/switch, with a one-line helper ("We'll ask for
  an expiration date each time you add this item").
- Primary "Create item" button. On success it returns to the flow with the new item
  selected.

## Screen 4 — Unit picker + create unit (bottom sheets)
- Unit picker: simple searchable list of units (name + abbreviation), with a
  "+ Create unit" action.
- Create unit sheet: **name** + optional **abbreviation**, primary "Create unit"
  button.

## Screen 5 — Expiration date picker
Standard mobile date picker (calendar/wheel), invoked from the expiration field.

## Visual tone / system hints (for consistency, adapt freely)
- Rounded cards, generous spacing, soft neutral surfaces, a single accent/primary
  color for actions, muted secondary text.
- Bottom sheets with a grabber handle for pickers and quick-create forms.
- Empty states use a soft icon tile + short heading + one-line helper + a primary
  button.
- Buttons: a filled primary and a quieter secondary/ghost.

## Deliverables requested
Mockups (light + dark if feasible) for: the main Add-items screen in its empty,
mid-session, and expiration-tracked states; the item picker (populated + empty);
the create-item sheet; and the unit picker/create sheets.
