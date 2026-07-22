import { X } from "lucide-react-native";
import { useImperativeHandle, useRef, type Ref } from "react";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CatalogIcon } from "@/components/icons";
import { BottomSheet, type BottomSheetRef } from "@/components/ui/BottomSheet";
import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/hooks/useThemeColors";

export interface CatalogInfoSheetRef {
  present: () => void;
}

const POINTS = [
  "Search by name or SKU to find any item.",
  "Tap an item to edit its details — name, SKU, description, default unit, and expiry tracking.",
  "Use the + button to add a new item to the catalog.",
  "An item that's on a par template or holding stock can't be deleted until those references are removed.",
];

/** Bottom sheet explaining what the Catalog screen does. */
export function CatalogInfoSheet({
  ref,
}: {
  ref?: Ref<CatalogInfoSheetRef>;
}) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const sheetRef = useRef<BottomSheetRef>(null);

  useImperativeHandle(ref, () => ({
    present: () => sheetRef.current?.present(),
  }));

  return (
    <BottomSheet ref={sheetRef} scrollable topInset={insets.top}>
      <View className="gap-4">
        <View className="flex-row items-start justify-between gap-3">
          <View className="flex-row items-center gap-2">
            <CatalogIcon size={22} color={colors.primary} />
            <Text variant="h3">About the Catalog</Text>
          </View>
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

        <Text variant="bodySmall" tone="muted">
          The Catalog is every item your organization tracks — the master list
          behind your locations and par templates.
        </Text>

        <View className="gap-3">
          {POINTS.map((point) => (
            <View key={point} className="flex-row gap-2">
              <Text variant="bodySmall" tone="muted">
                •
              </Text>
              <Text variant="bodySmall" tone="muted" className="flex-1">
                {point}
              </Text>
            </View>
          ))}
        </View>
      </View>
    </BottomSheet>
  );
}
