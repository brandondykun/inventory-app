import { View } from "react-native";

import { type AppIcon } from "@/components/icons";
import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/hooks/useThemeColors";
import { type BrandTokenSet } from "@/theme/theme-tokens";

/** Status families a badge can convey, mapped to theme tokens below. */
export type StatusTone = "warning" | "danger" | "success" | "muted";

type ToneStyle = {
  /** Tinted pill background (semantic Tailwind class). */
  container: string;
  /** Label color, expressed as a `Text` tone. */
  text: "warning" | "error" | "success" | "muted";
  /** Key into the active palette for the imperative icon color. */
  icon: keyof BrandTokenSet["light"];
};

const toneStyles: Record<StatusTone, ToneStyle> = {
  warning: { container: "bg-warning-soft", text: "warning", icon: "warning" },
  danger: { container: "bg-error-soft", text: "error", icon: "error" },
  success: { container: "bg-success-soft", text: "success", icon: "success" },
  muted: { container: "bg-surface-strong", text: "muted", icon: "textMuted" },
};

export interface StatusBadgeProps {
  tone: StatusTone;
  /** Icon component from the semantic registry (`@/components/icons`). */
  icon: AppIcon;
  label: string;
}

/**
 * A compact tinted pill (icon + label) for conveying a status at a glance — the
 * per-tone background/text/icon colors all resolve from theme tokens, so it
 * stays re-skinnable and correct in light and dark.
 */
export function StatusBadge({ tone, icon: Icon, label }: StatusBadgeProps) {
  const colors = useThemeColors();
  const style = toneStyles[tone];

  return (
    <View
      className={`flex-row items-center gap-1.5 rounded-full px-2.5 py-1 ${style.container}`}
    >
      <Icon size={13} color={colors[style.icon]} />
      <Text variant="caption" tone={style.text} className="font-semibold">
        {label}
      </Text>
    </View>
  );
}
