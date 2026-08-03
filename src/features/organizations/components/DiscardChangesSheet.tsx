import { useImperativeHandle, useRef, type Ref } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BottomSheet, type BottomSheetRef } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";

export interface DiscardChangesSheetRef {
  present: () => void;
}

export interface DiscardChangesSheetProps {
  ref?: Ref<DiscardChangesSheetRef>;
  /** Runs when the user confirms discarding, after the sheet dismisses. */
  onDiscard: () => void;
}

/**
 * "Discard changes?" confirm, presented before leaving a screen with unsaved
 * edits. A sheet rather than `Alert.alert` because the app ships to web.
 */
export function DiscardChangesSheet({
  ref,
  onDiscard,
}: DiscardChangesSheetProps) {
  const insets = useSafeAreaInsets();
  const sheetRef = useRef<BottomSheetRef>(null);

  useImperativeHandle(ref, () => ({
    present: () => sheetRef.current?.present(),
  }));

  return (
    <BottomSheet ref={sheetRef}>
      <View className="gap-4" style={{ paddingBottom: insets.bottom }}>
        <View className="gap-1">
          <Text variant="title">Discard changes?</Text>
          {/* eslint-disable-next-line react/no-unescaped-entities */}
          <Text tone="muted">Your title selection hasn't been saved.</Text>
        </View>
        <View className="flex-row gap-3">
          <View className="flex-1">
            <Button
              variant="secondary"
              label="Keep editing"
              onPress={() => sheetRef.current?.dismiss()}
            />
          </View>
          <View className="flex-1">
            <Button
              variant="danger"
              label="Discard"
              onPress={() => {
                sheetRef.current?.dismiss();
                onDiscard();
              }}
            />
          </View>
        </View>
      </View>
    </BottomSheet>
  );
}
