# Backend Brief — Item Details screen (for the `api` agent)

## Context
The app is adding an **Item Details** screen (opened as a modal from an item row
inside a location). It shows one item's stock in one location: on-hand vs par, a
details block, and a **Recent activity** feed. The frontend builds against the
existing API today; two pieces the design wants are not yet available and are
requested below. Everything else the screen needs already exists
(`/units/{unit_id}/overview/`, `/units/{unit_id}/adjustments/?item={item_id}`).

Please treat this as a **contract request** — the field names below are proposals;
if you pick different names, just tell us the final shape so we can type it.

## Ask 1 — Author display name on stock adjustments
**Why:** The Recent activity feed reads like "Maya Chen used 2 · 1h ago". Today
`StockAdjustment` only serializes `created_by` as a user UUID
(`apps/inventory/serializers.py::StockAdjustmentSerializer`), so we can render the
action, quantity, reason, and date, but not **who** did it.

**Request:** On the stock-adjustment read serializer (the payload returned from
`GET /organizations/{org_id}/units/{unit_id}/adjustments/`), expand the author to
a small read-only object alongside the existing `created_by` UUID, e.g.:

```jsonc
"created_by": "…uuid…",
"created_by_detail": { "id": "…uuid…", "name": "Maya Chen" }   // null when created_by is null
```

- `name` should be the user's display name (full name if available, else a sensible
  fallback like email/username — your call, just document it).
- Keep it read-only and null-safe (`created_by` is nullable via `SET_NULL`).
- Applies to the **list** endpoint we page for the activity feed; fine to include
  on the detail endpoint too for consistency.

## Ask 2 — Per-item "last counted" date in a location
**Why:** The Details block wants a "Last counted — Jun 24, 2026" row for the item
in this location. Count data lives in `InventorySubmission` /
`InventorySubmissionItem`, but that's **per-unit**, and there's no convenient
per-item last-counted value exposed to the client.

**Request:** Expose, per item, the date of the **most recent completed** submission
that counted that item in this unit. Preferred placement: add a field on the
**overview item** payload returned by
`GET /organizations/{org_id}/units/{unit_id}/overview/` (the objects the frontend
types as `OverviewItem`), e.g.:

```jsonc
"last_counted_at": "2026-06-24"   // ISO date, or null if never counted here
```

- "Counted" = the item appears on an `InventorySubmissionItem` whose submission has
  `status = "completed"`; use that submission's `completed_at` (date portion).
- Take the **latest** such date. Null when the item has never been counted in this
  unit.
- If putting it on the overview item is awkward, a small dedicated read endpoint
  (`/units/{unit_id}/items/{item_id}/…`) works too — just let us know the shape.

## Non-goals / notes
- **No item "category" field is being requested.** Items have no category concept
  and that's fine; the screen omits the category label the original mockup showed.
- No write endpoints are needed for this screen — the action buttons (Use/Add/
  Restock) are not being wired up in this first step. They will reuse the existing
  `POST …/adjustments/` when wired later; nothing new needed there.
- Both asks are **additive, read-only** serializer changes — no model/data changes
  are expected for Ask 1; Ask 2 is a derived/annotated read value.

## What the frontend does once these land
- Ask 1 → activity rows show the author name; until then they render without it.
- Ask 2 → the Details block shows the "Last counted" row; until then it's omitted.

Both are optional to the screen shipping — it degrades gracefully without them —
so they can be delivered independently and in any order.
