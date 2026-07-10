import { ChevronRight } from "lucide-react-native";
import { type ComponentType, type Ref } from "react";
import { Pressable, View } from "react-native";

import {
  AddItemIcon,
  AddSubunitIcon,
  ParTemplateIcon,
} from "@/components/icons";
import { BottomSheet, type BottomSheetRef } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/hooks/useThemeColors";

/**
 * Overflow-menu bottom sheet for a location's creation actions. Presented from
 * the detail screen's header `⋮` button. Selecting a row dismisses the sheet,
 * then calls back — the screen owns the actual navigation.
 */
export function LocationActionsSheet({
  ref,
  locationName,
  onAddItems,
  onCreateSubdivision,
  onCreateParTemplate,
}: {
  ref?: Ref<BottomSheetRef>;
  locationName?: string;
  onAddItems: () => void;
  onCreateSubdivision: () => void;
  onCreateParTemplate: () => void;
}) {
  // Dismiss before invoking the callback so the pushed screen animates in over
  // a closing sheet rather than under it. The ref is read inline inside these
  // event-handler closures (never during render).
  const select = (action: () => void) => () => {
    if (ref && typeof ref !== "function") ref.current?.dismiss();
    action();
  };

  return (
    <BottomSheet ref={ref}>
      <Text variant="h3" className="mb-1">
        {locationName ? `Add to ${locationName}` : "Add to location"}
      </Text>

      <View className="mt-2">
        <ActionRow
          icon={AddItemIcon}
          label="Add an item"
          description="Put a product and its quantity into this location."
          onPress={select(onAddItems)}
        />
        <ActionRow
          icon={AddSubunitIcon}
          label="Add a sub-unit"
          description="Subdivide this location, like a shelf or storage bin."
          onPress={select(onCreateSubdivision)}
          divider
        />
        <ActionRow
          icon={ParTemplateIcon}
          label="Create a par template"
          description="Set the ideal list of what should be stocked here."
          onPress={select(onCreateParTemplate)}
          divider
        />
      </View>

      <View className="mt-4">
        <Button label="Cancel" variant="tonal" onPress={select(() => {})} />
      </View>
    </BottomSheet>
  );
}

/**
 * One tappable menu row: rounded icon tile + label + description + chevron.
 * `divider` draws a hairline separator above the row (all rows but the first).
 */
function ActionRow({
  icon: Icon,
  label,
  description,
  onPress,
  divider = false,
}: {
  icon: ComponentType<{ size?: number; color?: string }>;
  label: string;
  description: string;
  onPress: () => void;
  divider?: boolean;
}) {
  const colors = useThemeColors();

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      className={`flex-row items-center gap-4 py-4 active:opacity-70 ${
        divider ? "border-t border-border" : ""
      }`}
    >
      <View className="h-12 w-12 items-center justify-center rounded-2xl bg-primary-soft">
        <Icon size={24} color={colors.primary} />
      </View>
      <View className="flex-1 gap-0.5">
        <Text variant="title">{label}</Text>
        <Text variant="bodySmall" tone="muted">
          {description}
        </Text>
      </View>
      <ChevronRight size={20} color={colors.textMuted} />
    </Pressable>
  );
}
