import * as Haptics from "expo-haptics";
import { Minus, Plus } from "lucide-react-native";
import { Pressable, View } from "react-native";

import { Text, type TextTone } from "@/components/ui/Text";
import { useThemeColors } from "@/hooks/useThemeColors";

import { stepQuantity } from "../par-template";

type Tone = "default" | "warning" | "primary";

export interface QuantityStepperProps {
  /** Short caption shown left of the value (e.g. "MIN", "PAR"). */
  label: string;
  /** Current value as a display string (see `formatQuantity`). */
  value: string;
  onChange: (next: string) => void;
  /** Colors the label + value. "warning" (amber) marks the restock threshold. */
  tone?: Tone;
  disabled?: boolean;
  /** Highlight this field as edited (value differs from the saved server value). */
  changed?: boolean;
}

// Color is applied via the Text `tone` prop (a single color class) rather than a
// `text-*` className, so it can't collide with Text's default `text-text` and get
// overridden by CSS ordering (which silently reverted the accent in dark mode).
const valueTone: Record<Tone, TextTone> = {
  default: "default",
  warning: "warning",
  primary: "primary",
};

const labelTone: Record<Tone, TextTone> = {
  default: "muted",
  warning: "warning",
  primary: "primary",
};

// The "edited" border + soft fill tracks the field's tone, so a changed MIN
// glows amber (warning) and a changed PAR glows indigo (primary).
const changedTone: Record<Tone, string> = {
  default: "border-primary bg-primary-soft",
  warning: "border-warning bg-warning-soft",
  primary: "border-primary bg-primary-soft",
};

/**
 * A labelled `– value +` stepper for whole/decimal quantities. Steps by 1 and
 * floors at 0 (via `stepQuantity`), firing a light haptic tick on each actual
 * change. Themed and cross-platform: the value is plain text (not an input), and
 * the −/+ are plain icon `Pressable`s with hover/press states.
 */
export function QuantityStepper({
  label,
  value,
  onChange,
  tone = "default",
  disabled = false,
  changed = false,
}: QuantityStepperProps) {
  const colors = useThemeColors();

  const step = (delta: number) => () => {
    const next = stepQuantity(value, delta);
    // Only buzz when the value truly changes (not when a decrement floors at 0).
    // `.catch` swallows the rejection expo-haptics throws on web.
    if (next !== value) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    onChange(next);
  };

  return (
    <View
      className={`h-11 flex-row items-center rounded-2xl border pl-3 pr-1 ${
        changed ? changedTone[tone] : "border-border-strong bg-background"
      } ${disabled ? "opacity-50" : ""}`}
    >
      <Text variant="overline" tone={labelTone[tone]}>
        {label}
      </Text>
      <StepButton
        icon={<Minus size={18} color={colors.textMuted} />}
        label={`Decrease ${label}`}
        onPress={step(-1)}
        disabled={disabled}
      />
      <Text
        variant="bodyLarge"
        tone={valueTone[tone]}
        className="flex-1 text-center font-bold"
      >
        {value}
      </Text>
      <StepButton
        icon={<Plus size={18} color={colors.textMuted} />}
        label={`Increase ${label}`}
        onPress={step(1)}
        disabled={disabled}
      />
    </View>
  );
}

function StepButton({
  icon,
  label,
  onPress,
  disabled,
}: {
  icon: React.ReactNode;
  label: string;
  onPress: () => void;
  disabled: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      disabled={disabled}
      hitSlop={8}
      className="h-9 w-9 items-center justify-center rounded-full hover:opacity-70 active:opacity-50"
    >
      {icon}
    </Pressable>
  );
}
