import { X } from "lucide-react-native";
import { useImperativeHandle, useRef, type Ref } from "react";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BottomSheet, type BottomSheetRef } from "@/components/ui/BottomSheet";
import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/hooks/useThemeColors";

export interface TitlePermissionsInfoSheetRef {
  present: () => void;
}

export interface TitlePermissionsInfoSheetProps {
  ref?: Ref<TitlePermissionsInfoSheetRef>;
}

/**
 * Explains to a non-admin why the titles list is read-only for them. Shown from
 * the manager's header, where an admin sees the add (+) button instead — a
 * silently absent button reads as a bug, an explanation reads as a rule.
 */
export function TitlePermissionsInfoSheet({
  ref,
}: TitlePermissionsInfoSheetProps) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const sheetRef = useRef<BottomSheetRef>(null);

  useImperativeHandle(ref, () => ({
    present: () => sheetRef.current?.present(),
  }));

  return (
    <BottomSheet ref={sheetRef} topInset={insets.top}>
      <View className="gap-4">
        <View className="flex-row items-start justify-between gap-3">
          <Text variant="h3" className="flex-1">
            Titles are managed by admins
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            hitSlop={8}
            onPress={() => sheetRef.current?.dismiss()}
            className="p-1 active:opacity-60"
          >
            <X size={22} color={colors.textMuted} />
          </Pressable>
        </View>
        <Text tone="muted">
          Only an organization admin can add, edit, or delete titles. You can
          view and search your organization’s titles here.
        </Text>
      </View>
    </BottomSheet>
  );
}
