import { Search } from "lucide-react-native";
import {
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  View,
} from "react-native";
import Animated, {
  Extrapolation,
  interpolate,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";

import { useThemeColors } from "@/hooks/useThemeColors";

import { TextInput } from "./TextInput";

/** Scroll distance over which the hairline ramps from invisible to solid. */
const HAIRLINE_FADE_DISTANCE = 48;

/**
 * Wires a list's scroll offset to a {@link StickySearchBar}. Returns a shared
 * value rather than state because the offset changes every frame while
 * scrolling — this way the bar re-styles on the UI thread without re-rendering
 * the screen or the list.
 *
 * Spread the handler onto the list: `<FlashList {...listScrollProps} />`.
 */
export function useSearchBarScrollFade() {
  const scrollY = useSharedValue(0);
  // Deliberately not memoized: passing scrollY as a useCallback dep and then
  // writing to it trips the React Compiler's "value passed to a hook" rule, and
  // a fresh handler identity costs the list nothing.
  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollY.value = event.nativeEvent.contentOffset.y;
  };

  return {
    scrollY,
    listScrollProps: { onScroll, scrollEventThrottle: 16 },
  };
}

export interface StickySearchBarProps {
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  /** Offset of the list below, from {@link useSearchBarScrollFade}. */
  scrollY: SharedValue<number>;
}

/**
 * A search field pinned above a list instead of scrolling within it — FlashList
 * v2 has no sticky-header support, so staying visible means living outside the
 * list.
 *
 * The bottom hairline only earns its keep once rows are passing underneath, so
 * its opacity tracks scroll offset directly: absent at rest, fully drawn once
 * the list has moved HAIRLINE_FADE_DISTANCE, and proportional in between, so it
 * follows the finger rather than snapping at a threshold. It's a separate
 * absolutely-positioned layer rather than a border on the bar itself, which
 * keeps this a plain opacity animation instead of interpolating a color toward
 * the background.
 */
export function StickySearchBar({
  value,
  onChangeText,
  placeholder,
  scrollY,
}: StickySearchBarProps) {
  const colors = useThemeColors();
  // Clamped, so over-scrolling past either end holds at 0 or 1 instead of
  // inverting the fade on the top bounce.
  const hairlineStyle = useAnimatedStyle(() => ({
    opacity: interpolate(
      scrollY.value,
      [0, HAIRLINE_FADE_DISTANCE],
      [0, 1],
      Extrapolation.CLAMP,
    ),
  }));

  return (
    <View className="bg-background px-4 pb-3 pt-4">
      <TextInput
        icon={<Search size={18} color={colors.textMuted} />}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        autoCapitalize="none"
        autoCorrect={false}
      />
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            height: 1,
            backgroundColor: colors.border,
          },
          hairlineStyle,
        ]}
      />
    </View>
  );
}
