import {
  BottomSheetBackdrop,
  BottomSheetModal,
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
}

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
      <BottomSheetView
        style={
          noPadding
            ? undefined
            : { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 32 }
        }
      >
        {children}
      </BottomSheetView>
    </BottomSheetModal>
  );
}
