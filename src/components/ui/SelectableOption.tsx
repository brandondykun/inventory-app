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
  disabled?: boolean;
  /** Defaults to the title; override when the title alone isn't descriptive. */
  accessibilityLabel?: string;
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
  disabled = false,
  accessibilityLabel,
}: SelectableOptionProps) {
  const colors = useThemeColors();

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled }}
      accessibilityLabel={accessibilityLabel ?? title}
      disabled={disabled}
      onPress={onPress}
      className={`w-full flex-row items-center gap-3 rounded-brand-card border p-4 ${
        selected ? HIGHLIGHT_SURFACE : "border-border-strong bg-card-muted"
      } ${disabled ? "opacity-50" : "active:opacity-90"}`}
    >
      {icon ? (
        <View className="h-11 w-11 shrink-0 items-center justify-center rounded-brand-input bg-primary-muted">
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

      {/* Radio indicator: filled primary + check when selected, hollow ring when
          not — mirrors the reference mockup. */}
      {selected ? (
        <View className="h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary">
          <Check size={14} color={colors.primaryForeground} strokeWidth={3} />
        </View>
      ) : (
        <View className="h-6 w-6 shrink-0 rounded-full border-2 border-border" />
      )}
    </Pressable>
  );
}
