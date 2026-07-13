import { type ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  Text,
  type PressableProps,
} from "react-native";

type Variant = "primary" | "secondary" | "tonal" | "ghost" | "danger";
type IconPosition = "left" | "right";

interface ButtonProps extends Omit<PressableProps, "children"> {
  label: string;
  variant?: Variant;
  loading?: boolean;
  /**
   * Optional icon (e.g. a lucide element) rendered beside the label. Set the
   * icon's own `size`/`color` on the element — the button doesn't recolor it,
   * so match it to the variant (e.g. `colors.primaryForeground` on primary).
   */
  icon?: ReactNode;
  /** Which side of the label the icon sits on. Defaults to "left". */
  iconPosition?: IconPosition;
}

const containerStyles: Record<Variant, string> = {
  primary: "bg-primary active:opacity-90",
  secondary: "bg-surface active:opacity-80",
  // One step lighter than `card`/sheet in both schemes, so it stays visible on
  // elevated surfaces where `secondary` (bg-surface) collides in dark mode.
  tonal: "bg-surface-strong active:opacity-80",
  ghost: "bg-transparent active:opacity-70",
  // Destructive action — subtle error-tinted fill with error-colored label.
  danger: "bg-error-soft active:opacity-80",
};

const labelStyles: Record<Variant, string> = {
  primary: "text-primary-foreground",
  secondary: "text-text",
  tonal: "text-text",
  ghost: "text-primary",
  danger: "text-error",
};

export function Button({
  label,
  variant = "primary",
  loading = false,
  icon,
  iconPosition = "left",
  disabled,
  ...props
}: ButtonProps) {
  const isDisabled = disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      disabled={isDisabled}
      className={`h-12 flex-row items-center justify-center gap-2 rounded-brand-btn px-4 ${containerStyles[variant]} ${
        isDisabled ? "opacity-50" : ""
      }`}
      {...props}
    >
      {loading ? (
        <ActivityIndicator color={variant === "primary" ? "#fff" : "#64748b"} />
      ) : (
        <>
          {iconPosition === "left" && icon}
          <Text className={`text-base font-semibold ${labelStyles[variant]}`}>
            {label}
          </Text>
          {iconPosition === "right" && icon}
        </>
      )}
    </Pressable>
  );
}
