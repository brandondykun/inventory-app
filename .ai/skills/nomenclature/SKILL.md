---
name: nomenclature
description: >-
  Use whenever you name a domain concept in UI copy, labels, screen titles, or
  identifiers, OR pick an icon for one, in this Expo app. The canonical source
  of truth for what we CALL things (Catalog, item, Par Template, subunit,
  location) and which lucide-react-native icon represents each — including the
  add/remove variants. Invoke before writing any user-facing label or choosing
  an icon so terminology and iconography stay consistent app-wide.
---

# Nomenclature & iconography

Single source of truth for the **words** and **icons** we use for domain
concepts across the app. Pick from here first; if a concept isn't listed, add it
here rather than inventing a one-off.

## Terminology (what we call things)

| Concept | Canonical term | Notes |
| --- | --- | --- |
| The set of items an organization owns/defines | **Catalog** | The org-level list. Capital-C "Catalog" as a proper noun for the feature. |
| A single product/thing tracked | **item** | Lowercase in prose. |
| The ideal stock list for a unit | **Par Template** | Proper noun, title-case. |
| A subdivision of a unit (shelf, bin, drawer) | **subunit** | Current code/UI copy uses the hyphenated "sub-unit"; treat "subunit" as canonical and migrate copy as you touch it. |
| A top-level inventory unit | **Location** | Provisional — kept as "Location" for now, may be renamed later. |
| An org-defined descriptive label a member can hold | **title** | Lowercase in prose ("add a title"); "Titles" as a screen/section label. Purely descriptive — carries no permissions and is unrelated to a member's role. |

## Icons

Consume icons through the **semantic icon registry** at `src/components/icons.ts`
(`@/components/icons`) — one named component per concept — NOT by importing from
`lucide-react-native` directly. The registry aliases each concept to a concrete
icon in one place, so re-skinning a concept is a single-line edit there.

Registry entries are typed as `AppIcon` — a deliberately small, source-agnostic
contract (`size`/`color`/`strokeWidth`), NOT lucide's full SVG type. Lucide icons
satisfy it today; a **custom icon is a drop-in replacement** as long as it accepts
those props, so an entry can be swapped from lucide to custom art without touching
any call site. Pass `size`/`color` as usual:

```tsx
import { ItemIcon } from "@/components/icons";

<ItemIcon size={20} color={colors.primary} />;
```

| Concept / action | Registry component | Current lucide icon |
| --- | --- | --- |
| Item | `ItemIcon` | `Tag` |
| Add an item | `AddItemIcon` | `TagPlus` |
| Remove an item | `RemoveItemIcon` | `TagX` |
| Catalog | `CatalogIcon` | `NotebookText` |
| Par Template (all actions, for now) | `ParTemplateIcon` | `ClipboardList` |
| Subunit | `SubunitIcon` | `Folder` |
| Add a subunit | `AddSubunitIcon` | `FolderPlus` |
| Remove a subunit | `RemoveSubunitIcon` | `FolderMinus` |
| Location (top-level unit) | `LocationIcon` | `MapPin` |
| Edit an existing record | `EditIcon` | `Pencil` |
| Below min (under restock minimum) | `BelowMinIcon` | `TrendingDown` (red via `colors.error`) |
| Below par (under par target) | `BelowParIcon` | `TrendingDown` (amber via `colors.warning`) |
| Expiring soon | `ExpiringIcon` | `Clock` |
| At par (healthy) | `AtParIcon` | `CircleCheck` |
| No items (empty location) | `NoItemsIcon` | `TagX` (shared with remove-item) |
| Team members | `MembersIcon` | `Users` |
| Title (member title) | `TitleIcon` | `IdCard` |
| Plan / billing | `PlanIcon` | `Award` |
| Sub-unit type | `UnitTypeIcon` | `Box` |
| Unit of measure | `UnitOfMeasureIcon` | `Ruler` |

## Rules

- For any concept above, import its component from `@/components/icons`. Do
  **not** import the raw lucide icon directly or substitute a similar-looking
  one (e.g. `SquarePlus` for adding an item, `ClipboardCheck` for a par
  template) — that defeats the single-source-of-truth registry.
- Changing what a concept looks like = edit the one alias in
  `src/components/icons.ts`. Never change it at a call site.
- Match the surrounding styling conventions from the **theming** skill — color
  icons via tokens (`colors.primary`, `colors.textMain`), never hardcoded.
- When you introduce a new domain concept, add its term here AND its component to
  the registry in the same PR so the convention never drifts.
