import { Text as RNText, type TextProps as RNTextProps } from "react-native";

/** Typographic scale — controls size, weight, and line height. */
export type TextVariant =
  | "h1"
  | "h2"
  | "h3"
  | "h4"
  | "title"
  | "subtitle"
  | "bodyLarge"
  | "body"
  | "bodySmall"
  | "label"
  | "caption"
  | "overline";

/** Semantic color — adapts automatically to light/dark mode. */
export type TextTone =
  | "default"
  | "muted"
  | "primary"
  | "inverse"
  | "success"
  | "error"
  | "warning";

const variantStyles: Record<TextVariant, string> = {
  h1: "text-4xl font-bold",
  h2: "text-3xl font-bold",
  h3: "text-2xl font-semibold",
  h4: "text-xl font-semibold",
  title: "text-lg font-semibold",
  subtitle: "text-base font-medium",
  bodyLarge: "text-lg",
  body: "text-base",
  bodySmall: "text-sm",
  label: "text-sm font-medium",
  caption: "text-xs",
  overline: "text-xs font-semibold uppercase tracking-wide",
};

const toneStyles: Record<TextTone, string> = {
  default: "text-text",
  muted: "text-text-muted",
  primary: "text-primary",
  inverse: "text-primary-foreground",
  success: "text-success",
  error: "text-error",
  warning: "text-warning",
};

export interface TextProps extends RNTextProps {
  variant?: TextVariant;
  tone?: TextTone;
  /** Extra classes; appended last so callers can override defaults. */
  className?: string;
}

export function Text({
  variant = "body",
  tone = "default",
  className,
  ...props
}: TextProps) {
  return (
    <RNText
      className={`${variantStyles[variant]} ${toneStyles[tone]} ${className ?? ""}`}
      {...props}
    />
  );
}
