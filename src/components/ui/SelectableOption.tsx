import { Check } from "lucide-react-native";
import { type ReactNode } from "react";
import { Pressable, View } from "react-native";

import { useThemeColors } from "@/hooks/useThemeColors";

import { HIGHLIGHT_SURFACE } from "./Callout";
import { Text } from "./Text";

export interface SelectableOptionProps {
  /** Whether this option is currently chosen. */
  selected: boolean;
  onPress: () => void;
  title: string;
  /** Optional supporting line under the title. */
  description?: string;
  /**
   * Optional leading glyph, rendered inside a tinted tile. Set the element's own
   * `size`/`color` (use `useThemeColors().primary` to match the tile). Omit to
   * hide the tile entirely.
   */
  icon?: ReactNode;
  /**
   * Optional trailing glyph/badge shown just before the radio indicator. Style
   * its own `size`/`color`. Use for a compact status hint (e.g. an expiration
   * icon) instead of spending a second description line on it.
   */
  accessory?: ReactNode;
  disabled?: boolean;
  /** Defaults to the title; override when the title alone isn't descriptive. */
  accessibilityLabel?: string;
  /**
   * Tighter padding and a smaller icon tile / radio, so more rows fit on screen.
   * Use for long pick-from lists (e.g. the item catalog) rather than short,
   * card-like choice sets.
   */
  compact?: boolean;
}

/**
 * A single-select option card: a bordered row with an optional icon tile, a
 * title/description, and a trailing radio indicator. Selecting flips the card to
 * a primary-tinted fill with a primary border and a filled check, so the choice
 * reads clearly in both light and dark. Reusable for any "pick one" list (unit
 * types, template sources, plans, …); render a set of these and lift the
 * selected value into the parent.
 */
export function SelectableOption({
  selected,
  onPress,
  title,
  description,
  icon,
  accessory,
  disabled = false,
  accessibilityLabel,
  compact = false,
}: SelectableOptionProps) {
  const colors = useThemeColors();

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled }}
      accessibilityLabel={accessibilityLabel ?? title}
      disabled={disabled}
      onPress={onPress}
      className={`w-full flex-row items-center rounded-brand-card border ${
        compact ? "gap-2.5 px-3 py-2" : "gap-3 p-4"
      } ${
        selected ? HIGHLIGHT_SURFACE : "border-border-strong bg-card-muted"
      } ${disabled ? "opacity-50" : "active:opacity-90"}`}
    >
      {icon ? (
        <View
          className={`shrink-0 items-center justify-center rounded-brand-input bg-primary-muted ${
            compact ? "h-8 w-8" : "h-11 w-11"
          }`}
        >
          {icon}
        </View>
      ) : null}

      <View className="flex-1 gap-0.5">
        <Text className="font-semibold" numberOfLines={1}>
          {title}
        </Text>
        {description ? (
          <Text variant="bodySmall" tone="muted" numberOfLines={2}>
            {description}
          </Text>
        ) : null}
      </View>

      {/* When the radio follows, pull the badge toward it (negative margin
          cancels most of the row gap) so it hugs the radio rather than floating
          mid-row. In `compact` there's no radio, so let it sit on the row's own
          right padding. */}
      {accessory ? (
        <View className={`shrink-0 ${compact ? "" : "-mr-1"}`}>{accessory}</View>
      ) : null}

      {/* Radio indicator: filled primary + check when selected, hollow ring when
          not — mirrors the reference mockup. Omitted in `compact`, where the
          border + background change alone signals selection. */}
      {compact ? null : selected ? (
        <View className="h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary">
          <Check size={14} color={colors.primaryForeground} strokeWidth={3} />
        </View>
      ) : (
        <View className="h-6 w-6 shrink-0 rounded-full border-2 border-border" />
      )}
    </Pressable>
  );
}
