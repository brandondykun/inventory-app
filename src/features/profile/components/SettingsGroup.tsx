import { ChevronRight } from "lucide-react-native";
import { Children, Fragment, type ReactNode } from "react";
import { Pressable, View } from "react-native";

import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/hooks/useThemeColors";

interface SettingsRowProps {
  /** Leading icon element — set its own `size`/`color` (e.g. `colors.primary`). */
  icon: ReactNode;
  label: string;
  /** Optional trailing content (e.g. a value or a switch). */
  right?: ReactNode;
  /** Show a trailing chevron to signal the row navigates somewhere. */
  showChevron?: boolean;
  /** Omit to render a static (non-interactive) placeholder row. */
  onPress?: () => void;
}

/**
 * A single settings row: leading icon, label, optional trailing value/chevron.
 * Interactive only when `onPress` is provided — placeholder rows render as
 * plain (non-focusable) content.
 */
export function SettingsRow({
  icon,
  label,
  right,
  showChevron = false,
  onPress,
}: SettingsRowProps) {
  const colors = useThemeColors();

  const content = (
    <View className="flex-row items-center gap-3 px-4 py-3.5">
      {icon}
      <Text variant="body" className="flex-1">
        {label}
      </Text>
      {right}
      {showChevron ? (
        <ChevronRight size={18} color={colors.textMuted} />
      ) : null}
    </View>
  );

  if (!onPress) return content;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="active:opacity-70 hover:bg-surface"
    >
      {content}
    </Pressable>
  );
}

/**
 * Groups `SettingsRow`s into a single themed card, inserting hairline dividers
 * between them (matching the app's card + divider pattern).
 */
export function SettingsGroup({ children }: { children: ReactNode }) {
  const rows = Children.toArray(children);

  return (
    <View className="overflow-hidden rounded-brand-card border border-border bg-card">
      {rows.map((row, index) => (
        <Fragment key={index}>
          {index > 0 ? <View className="mx-4 h-px bg-border" /> : null}
          {row}
        </Fragment>
      ))}
    </View>
  );
}
