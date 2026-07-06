import { Info, type LucideIcon } from "lucide-react-native";
import { type ReactNode } from "react";
import { View } from "react-native";

import { useThemeColors } from "@/hooks/useThemeColors";

import { Text } from "./Text";

/**
 * The app's "highlight" surface: a primary border over a `primary-soft` fill.
 * Shared source of truth for the selected-card look (`SelectableOption`) and
 * important message sections (`Callout`) so they can't drift apart. Pairs with
 * `border` for width and a `rounded-*` radius on the element.
 */
export const HIGHLIGHT_SURFACE = "border-primary bg-primary-soft";

export interface CalloutProps {
  /** The message. */
  children: ReactNode;
  /** Leading glyph, tinted `primary`. Defaults to an info icon. */
  icon?: LucideIcon;
}

/**
 * An important-message section in the app's highlight treatment (primary border
 * + `primary-soft` fill), with a leading icon. Use for notes the user should
 * read — e.g. "this will be visible to everyone."
 */
export function Callout({ children, icon: Icon = Info }: CalloutProps) {
  const colors = useThemeColors();

  return (
    <View
      className={`flex-row items-start gap-2 rounded-brand-input border p-3 ${HIGHLIGHT_SURFACE}`}
    >
      <Icon size={18} color={colors.primary} />
      <Text variant="bodySmall" tone="muted" className="flex-1">
        {children}
      </Text>
    </View>
  );
}
