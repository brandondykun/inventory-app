import {
  ActivityIndicator,
  Pressable,
  Text,
  type PressableProps,
} from "react-native";

type Variant = "primary" | "secondary" | "ghost";

interface ButtonProps extends Omit<PressableProps, "children"> {
  label: string;
  variant?: Variant;
  loading?: boolean;
}

const containerStyles: Record<Variant, string> = {
  primary: "bg-primary active:opacity-90",
  secondary: "bg-surface active:opacity-80",
  ghost: "bg-transparent active:opacity-70",
};

const labelStyles: Record<Variant, string> = {
  primary: "text-primary-foreground",
  secondary: "text-text",
  ghost: "text-primary",
};

export function Button({
  label,
  variant = "primary",
  loading = false,
  disabled,
  ...props
}: ButtonProps) {
  const isDisabled = disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      disabled={isDisabled}
      className={`h-12 flex-row items-center justify-center rounded-brand-btn px-4 ${containerStyles[variant]} ${
        isDisabled ? "opacity-50" : ""
      }`}
      {...props}
    >
      {loading ? (
        <ActivityIndicator color={variant === "primary" ? "#fff" : "#64748b"} />
      ) : (
        <Text className={`text-base font-semibold ${labelStyles[variant]}`}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}
