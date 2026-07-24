import { ChevronRight } from "lucide-react-native";
import { type ReactNode } from "react";
import { Pressable, View } from "react-native";

import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/hooks/useThemeColors";

interface PlanUsageRowProps {
  /** Leading icon element; set its own `size`/`color`. */
  icon: ReactNode;
  label: string;
  subtitle: string;
  /** The usage number, or a placeholder string ("—") while a count loads. */
  used: number | string;
  /** Right-side cap label ("25", "∞"). Omit to show `used` alone (no ` / cap`). */
  capLabel?: string;
  atLimit: boolean;
  /** Omit to render a static (display-only) row with no chevron. */
  onPress?: () => void;
}

/**
 * One plan-usage row: leading icon tile, label + subtitle, and a `used / cap`
 * readout (or `used` alone when `capLabel` is omitted — used by the per-level
 * unit-type rows that share one pooled limit). Interactive (with a chevron)
 * only when `onPress` is provided.
 */
export function PlanUsageRow({
  icon,
  label,
  subtitle,
  used,
  capLabel,
  atLimit,
  onPress,
}: PlanUsageRowProps) {
  const colors = useThemeColors();

  const content = (
    <View className="flex-row items-center gap-3 px-4 py-3.5">
      <View className="h-10 w-10 items-center justify-center rounded-brand-input bg-primary-muted">
        {icon}
      </View>
      <View className="flex-1">
        <Text variant="label">{label}</Text>
        <Text variant="caption" tone="muted">
          {subtitle}
        </Text>
      </View>
      <View className="flex-row items-baseline">
        <Text variant="title" tone={atLimit ? "warning" : "default"}>
          {used}
        </Text>
        {capLabel !== undefined ? (
          <Text variant="body" tone="muted">
            {" / "}
            {capLabel}
          </Text>
        ) : null}
      </View>
      {onPress ? <ChevronRight size={18} color={colors.textMuted} /> : null}
    </View>
  );

  if (!onPress) return content;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Manage ${label}`}
      className="active:opacity-70 hover:bg-surface"
    >
      {content}
    </Pressable>
  );
}
