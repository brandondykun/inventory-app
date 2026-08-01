/**
 * Semantic icon registry — the single place that maps a domain concept to a
 * concrete `lucide-react-native` icon. Import these instead of lucide icons
 * directly, so re-skinning what an "item" (or subunit, catalog, …) looks like
 * is a one-line edit here rather than a find-and-replace across the app.
 *
 * These are direct component aliases: every lucide icon shares the same prop
 * signature (`LucideIcon` — size, color, strokeWidth, …), so callers pass those
 * props exactly as they would to the underlying icon:
 *
 *   import { ItemIcon } from "@/components/icons";
 *   <ItemIcon size={20} color={colors.primary} />
 *
 * Canonical concept ↔ icon mapping is documented in the `nomenclature` skill
 * (`.ai/skills/nomenclature`); keep the two in sync.
 */
import { type ComponentType } from "react";

import {
  Award,
  Box,
  CircleCheck,
  ClipboardList,
  Clock,
  Folder,
  FolderMinus,
  FolderPlus,
  IdCard,
  MapPin,
  MoreVertical,
  NotebookText,
  Pencil,
  Ruler,
  Tag,
  TagPlus,
  TagX,
  TrendingDown,
  Users,
} from "lucide-react-native";

/**
 * The icon contract every registry entry honors — deliberately the small prop
 * surface our call sites actually use, NOT lucide's full SVG type. Lucide icons
 * satisfy it, and so does any custom icon that accepts these props, so swapping
 * a concept's icon (lucide → custom) stays a one-line change here with no
 * call-site fallout. Add a prop only when a call site genuinely needs it.
 */
export type AppIcon = ComponentType<{
  size?: number;
  color?: string;
  strokeWidth?: number;
}>;

// Items
export const ItemIcon: AppIcon = Tag;
export const AddItemIcon: AppIcon = TagPlus;
export const RemoveItemIcon: AppIcon = TagX;

// Catalog — the set of items an organization owns/defines
export const CatalogIcon: AppIcon = NotebookText;

// Par templates
export const ParTemplateIcon: AppIcon = ClipboardList;

// Subunits
export const SubunitIcon: AppIcon = Folder;
export const AddSubunitIcon: AppIcon = FolderPlus;
export const RemoveSubunitIcon: AppIcon = FolderMinus;

// Locations — top-level inventory units
export const LocationIcon: AppIcon = MapPin;

/** Header overflow ("kebab") menu — opens a screen's actions sheet. */
export const OverflowMenuIcon: AppIcon = MoreVertical;

/** Edit an existing record — on a button, a sheet action, or as the affordance
 *  on a card that opens an editor. Never a chevron: that promises navigation. */
export const EditIcon: AppIcon = Pencil;

// Inventory status — par/expiration health surfaced on location cards
// Both tiers share the trending-down glyph; color carries the urgency (red vs.
// amber), set by the call site via colors.error / colors.warning.
export const BelowMinIcon: AppIcon = TrendingDown; // urgent: under restock min
export const BelowParIcon: AppIcon = TrendingDown; // softer: under par target
export const ExpiringIcon: AppIcon = Clock;
export const AtParIcon: AppIcon = CircleCheck;
export const NoItemsIcon: AppIcon = TagX;

// Organization / plan management
export const MembersIcon: AppIcon = Users;
export const PlanIcon: AppIcon = Award;
/** A title — an org-defined descriptive label a member can hold ("EMT"). */
export const TitleIcon: AppIcon = IdCard;
export const UnitTypeIcon: AppIcon = Box;
export const UnitOfMeasureIcon: AppIcon = Ruler;
