import * as Haptics from "expo-haptics";
import { Minus, Plus } from "lucide-react-native";
import { Pressable, View } from "react-native";
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useDerivedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";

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
  /** Lower bound for the value (inclusive). Floors at 0 regardless. */
  min?: number;
  /** Upper bound for the value (inclusive). Defaults to no cap. */
  max?: number;
  /**
   * Fired when a step is stopped by the sibling bound (`max` on +, `min` on −) —
   * i.e. the user pressed toward the bound but the value is already pinned to it.
   * The parent uses this to flash the *blocking* field (see `flashTick`).
   */
  onBlocked?: () => void;
  /**
   * A nonce; each time it changes, this field's value flashes red — the cue that
   * it's the bound blocking the sibling (e.g. PAR flashes when MIN can't rise).
   */
  flashTick?: number;
}

const labelTone: Record<Tone, TextTone> = {
  default: "muted",
  warning: "warning",
  primary: "primary",
};

// The value's resting color per tone, read from the palette so the flash can
// animate back to it (an animated `color` style can't use a Tailwind class).
const restColorKey: Record<Tone, "textMain" | "warning" | "primary"> = {
  default: "textMain",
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
 * clamps to `[min, max]` (via `stepQuantity`), firing a light haptic tick on each
 * actual change. When a step is pinned at the sibling bound it instead buzzes a
 * warning and calls `onBlocked`, so the parent can flash the blocking field.
 * Themed and cross-platform: the value is plain text (not an input), and the −/+
 * are plain icon `Pressable`s with hover/press states.
 */
export function QuantityStepper({
  label,
  value,
  onChange,
  tone = "default",
  disabled = false,
  changed = false,
  min,
  max,
  onBlocked,
  flashTick,
}: QuantityStepperProps) {
  const colors = useThemeColors();

  // Dim the −/+ once the value sits at a bound so the stepper visibly signals it
  // can't go further (e.g. MIN can't climb past PAR). The button stays pressable
  // so a blocked press can still cue the user by flashing the blocking field.
  const numeric = Number(value);
  const atMin = Number.isFinite(numeric) && numeric <= Math.max(0, min ?? 0);
  const atMax =
    max !== undefined && Number.isFinite(numeric) && numeric >= max;

  // Flash the value red on each `flashTick` change: a quick double pulse toward
  // `error` and back to the resting tone color. Derived from `flashTick` (rather
  // than imperatively set) so it re-runs on each bump — matching the Switch
  // pattern — and runs off the JS thread, working on web too.
  const restColor = colors[restColorKey[tone]];
  const flash = useDerivedValue(
    () =>
      flashTick
        ? withSequence(
            withTiming(1, { duration: 100 }),
            withTiming(0, { duration: 110 }),
            withTiming(1, { duration: 100 }),
            withTiming(0, { duration: 260 }),
          )
        : 0,
    [flashTick],
  );
  const valueStyle = useAnimatedStyle(() => ({
    color: interpolateColor(flash.value, [0, 1], [restColor, colors.error]),
  }));

  const step = (delta: number) => () => {
    const next = stepQuantity(value, delta, { min, max });
    if (next === value) {
      // Pinned. If it's the sibling bound (not the plain 0 floor) that stopped
      // us, warn-buzz and let the parent flash the field that's doing the
      // blocking; a bare floor-at-0 stays a silent no-op.
      const blockedByMax = delta > 0 && max !== undefined && numeric >= max;
      const blockedByMin =
        delta < 0 && min !== undefined && numeric <= min && numeric > 0;
      if (blockedByMax || blockedByMin) {
        Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Warning,
        ).catch(() => {});
        onBlocked?.();
      }
      return;
    }
    // `.catch` swallows the rejection expo-haptics throws on web.
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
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
        dimmed={atMin}
      />
      <Animated.Text
        style={[
          {
            flex: 1,
            textAlign: "center",
            fontSize: 18,
            lineHeight: 28,
            fontWeight: "700",
          },
          valueStyle,
        ]}
      >
        {value}
      </Animated.Text>
      <StepButton
        icon={<Plus size={18} color={colors.textMuted} />}
        label={`Increase ${label}`}
        onPress={step(1)}
        disabled={disabled}
        dimmed={atMax}
      />
    </View>
  );
}

function StepButton({
  icon,
  label,
  onPress,
  disabled,
  dimmed,
}: {
  icon: React.ReactNode;
  label: string;
  onPress: () => void;
  disabled: boolean;
  /** At a bound: looks non-interactive but still fires (to cue the blocker). */
  dimmed: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      disabled={disabled}
      hitSlop={8}
      className={`h-9 w-9 items-center justify-center rounded-full hover:opacity-70 active:opacity-50 ${
        disabled || dimmed ? "opacity-30" : ""
      }`}
    >
      {icon}
    </Pressable>
  );
}
