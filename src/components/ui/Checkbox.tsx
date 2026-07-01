import * as Haptics from "expo-haptics";
import { Check } from "lucide-react-native";
import { Pressable } from "react-native";
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useDerivedValue,
  withTiming,
} from "react-native-reanimated";

import { useThemeColors } from "@/hooks/useThemeColors";

import { Text } from "./Text";

const BOX_SIZE = 22;
const ICON_SIZE = 16;

export interface CheckboxProps {
  value: boolean;
  onValueChange: (value: boolean) => void;
  /** Optional label rendered beside the box; pressing it toggles the box. */
  label?: string;
  disabled?: boolean;
  /** Trigger a light haptic tap on toggle. Defaults to off. */
  haptics?: boolean;
}

/**
 * A controlled checkbox with an animated fill. The whole row is pressable, so
 * tapping the label toggles the box just like tapping the box itself.
 */
export function Checkbox({
  value,
  onValueChange,
  label,
  disabled = false,
  haptics = false,
}: CheckboxProps) {
  const colors = useThemeColors();

  const handlePress = () => {
    if (haptics) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    onValueChange(!value);
  };
  const progress = useDerivedValue(
    () => withTiming(value ? 1 : 0, { duration: 150 }),
    [value],
  );

  const boxStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      progress.value,
      [0, 1],
      [colors.surface, colors.primary],
    ),
    borderColor: interpolateColor(
      progress.value,
      [0, 1],
      [colors.border, colors.primary],
    ),
  }));

  const checkStyle = useAnimatedStyle(() => ({ opacity: progress.value }));

  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: value, disabled }}
      accessibilityLabel={label}
      disabled={disabled}
      onPress={handlePress}
      className="flex-row items-center gap-2.5"
      style={{ opacity: disabled ? 0.5 : 1 }}
    >
      <Animated.View
        style={[
          {
            width: BOX_SIZE,
            height: BOX_SIZE,
            borderRadius: 6,
            borderWidth: 2,
            alignItems: "center",
            justifyContent: "center",
          },
          boxStyle,
        ]}
      >
        <Animated.View style={checkStyle}>
          <Check
            size={ICON_SIZE}
            color={colors.primaryForeground}
            strokeWidth={3}
          />
        </Animated.View>
      </Animated.View>
      {label ? <Text variant="body">{label}</Text> : null}
    </Pressable>
  );
}
