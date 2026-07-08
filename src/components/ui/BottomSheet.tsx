import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetScrollView,
  BottomSheetView,
  type BottomSheetBackdropProps,
  type BottomSheetModalProps,
} from "@gorhom/bottom-sheet";
import { useCallback, type Ref } from "react";

import { useThemeColors } from "@/hooks/useThemeColors";

/** Imperative handle type — use with `useRef<BottomSheetRef>(null)`. */
export type BottomSheetRef = BottomSheetModal;

export interface BottomSheetProps extends Omit<
  BottomSheetModalProps,
  "children" | "ref"
> {
  ref?: Ref<BottomSheetModal>;
  children: React.ReactNode;
  /** Disable the default inner padding when you need a full-bleed layout. */
  noPadding?: boolean;
  /**
   * Render the content inside a scrollable view instead of a fixed one. Use for
   * sheets whose content can exceed the available height (e.g. tall forms) —
   * combined with a `topInset`, the sheet caps at the safe area and the body
   * scrolls rather than being clipped or sliding under the notch.
   */
  scrollable?: boolean;
}

const CONTENT_PADDING = {
  paddingHorizontal: 24,
  paddingTop: 8,
  paddingBottom: 32,
} as const;

/**
 * A themed wrapper around `@gorhom/bottom-sheet`'s modal. Provides a consistent
 * background, handle, and dimmed backdrop (tap to dismiss), and auto-sizes to
 * its content unless you pass `snapPoints`.
 *
 * Requires `<BottomSheetModalProvider>` near the app root (already wired up in
 * the root layout). Present/dismiss imperatively:
 *
 *   const ref = useRef<BottomSheetRef>(null);
 *   <BottomSheet ref={ref}><Text>…</Text></BottomSheet>
 *   ref.current?.present();
 */
export function BottomSheet({
  ref,
  children,
  noPadding = false,
  scrollable = false,
  ...props
}: BottomSheetProps) {
  const colors = useThemeColors();

  const renderBackdrop = useCallback(
    (backdropProps: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...backdropProps}
        appearsOnIndex={0}
        disappearsOnIndex={-1}
        pressBehavior="close"
      />
    ),
    [],
  );

  return (
    <BottomSheetModal
      ref={ref}
      backdropComponent={renderBackdrop}
      backgroundStyle={{ backgroundColor: colors.card }}
      handleIndicatorStyle={{ backgroundColor: colors.border }}
      {...props}
    >
      {scrollable ? (
        <BottomSheetScrollView
          contentContainerStyle={noPadding ? undefined : CONTENT_PADDING}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </BottomSheetScrollView>
      ) : (
        <BottomSheetView style={noPadding ? undefined : CONTENT_PADDING}>
          {children}
        </BottomSheetView>
      )}
    </BottomSheetModal>
  );
}
