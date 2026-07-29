import { ActivityIndicator, Pressable, View } from "react-native";
import { initialWindowMetrics } from "react-native-safe-area-context";

import { useModalDismiss } from "@/hooks/useModalDismiss";
import { useThemeColors } from "@/hooks/useThemeColors";

import { Text } from "./Text";

export interface FloatingCloseButtonProps {
  /**
   * Override the dismiss behaviour. Defaults to the shared modal dismiss (pop
   * back, or replace to the root when there's no history — e.g. deep links).
   */
  onPress?: () => void;
  /** Pill label. Defaults to "Close". */
  label?: string;
  /**
   * Show a spinner in place of the label and block presses — e.g. while an
   * async action the pill triggers (like a save-and-close) is in flight.
   */
  loading?: boolean;
  /**
   * Optional count shown as a badge to the right of the label (e.g. the number
   * of pending changes a "Save & close" press will write). Rendered only when
   * greater than 0 and not loading.
   */
  count?: number;
}

/** Gap between the pill and the safe-area inset (clears the home indicator). */
const BOTTOM_GAP = 16;
/** Pill height: `py-3` (12 top + 12 bottom) around the ~20px label line. */
const PILL_HEIGHT = 44;
/** Breathing room between the last scroll content and the top of the pill. */
const CONTENT_GAP = 16;

/**
 * True device bottom inset (home indicator), read from the window metrics
 * captured at launch rather than `useSafeAreaInsets()`. This component lives on
 * screens presented as native modals *over* the native tab bar; inside a tab
 * navigator the context `useSafeAreaInsets().bottom` is inflated by the tab
 * bar's height, and the modal inherits that inflated value through the React
 * tree even though the tab bar isn't visible — which floats the pill far too
 * high. The window metrics aren't touched by any navigator, so they give the
 * real home-indicator inset (0 where there's none, e.g. web). Static for the
 * app's lifetime, which is fine for a bottom inset.
 */
const BOTTOM_INSET = initialWindowMetrics?.insets.bottom ?? 0;

/**
 * Total bottom padding a scrolling screen must set so its content clears the
 * floating pill instead of scrolling behind it. Already includes the device
 * inset, so consumers use it directly as `paddingBottom` — do NOT add
 * `insets.bottom` on top (that's the inflated value this component avoids).
 */
export const FLOATING_CLOSE_CLEARANCE =
  BOTTOM_INSET + BOTTOM_GAP + PILL_HEIGHT + CONTENT_GAP;

/**
 * A primary-colored "Close" pill floating at the bottom-center of a screen,
 * giving a reachable dismiss target for modal screens whose only other close
 * affordance is the far top-left header X. It's filled with the primary color
 * (rather than a muted card fill) so it stands off the content behind it.
 *
 * The full-width wrapper is `pointerEvents="box-none"` so only the pill itself
 * captures touches — the rest of the band stays transparent to scrolls and taps
 * on the content beneath. Positioned absolutely above the safe-area inset; plain
 * layout + a shadow (no native-only APIs), so it renders on web as well.
 */
export function FloatingCloseButton({
  onPress,
  label = "Close",
  loading = false,
  count,
}: FloatingCloseButtonProps) {
  const colors = useThemeColors();
  const dismissModal = useModalDismiss();
  const dismiss = onPress ?? dismissModal;

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: BOTTOM_INSET + BOTTOM_GAP,
        alignItems: "center",
      }}
    >
      <Pressable
        onPress={dismiss}
        disabled={loading}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ busy: loading, disabled: loading }}
        // `min-w` keeps the pill from collapsing to the spinner's width while
        // loading, so it doesn't visibly shrink mid-press.
        className="min-w-[140px] flex-row items-center justify-center rounded-full border border-surface-strong bg-primary px-8 py-3 active:opacity-90"
        style={{
          shadowColor: "#000",
          shadowOpacity: 0.2,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 6 },
          elevation: 6,
        }}
      >
        {loading ? (
          <ActivityIndicator color={colors.primaryForeground} />
        ) : (
          <>
            <Text tone="inverse" className="text-base font-semibold">
              {label}
            </Text>
            {count && count > 0 ? (
              <View className="ml-2 h-6 min-w-6 items-center justify-center rounded-full bg-primary-foreground px-1.5">
                <Text tone="primary" className="text-sm font-bold">
                  {count}
                </Text>
              </View>
            ) : null}
          </>
        )}
      </Pressable>
    </View>
  );
}
