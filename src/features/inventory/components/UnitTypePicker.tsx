import { ChevronDown, Plus } from "lucide-react-native";
import { useRef } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";

import { UnitTypeIcon } from "@/components/icons";
import { BottomSheet, type BottomSheetRef } from "@/components/ui/BottomSheet";
import { SelectableOption } from "@/components/ui/SelectableOption";
import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/hooks/useThemeColors";

import type { UnitLevel, UnitType } from "../types";

export interface UnitTypePickerProps {
  /** The unit level being created — drives the noun ("unit type" for top-level
   *  locations vs. "sub-unit type" for subdivisions). */
  level: UnitLevel;
  /** Selected `UnitType` UUID, or "" when nothing is chosen yet. */
  value: string;
  onChange: (unitTypeId: string) => void;
  unitTypes: UnitType[];
  isPending: boolean;
  isError: boolean;
  /** Validation message from the form, shown under the field. */
  error?: string;
  /**
   * Opens the caller's create-unit-type sheet. Fires immediately (not on
   * dismiss) so that sheet can stack on top while this one closes behind it.
   */
  onCreateType: () => void;
}

/**
 * Required unit-type selector. There's no native select in the kit, so a
 * pressable "dropdown" field opens the themed BottomSheet with the org's unit
 * types (which are few per org, and never empty thanks to per-org defaults).
 * Laid out so a future "+ add unit type" button can sit beside the field.
 */
export function UnitTypePicker({
  level,
  value,
  onChange,
  unitTypes,
  isPending,
  isError,
  error,
  onCreateType,
}: UnitTypePickerProps) {
  const colors = useThemeColors();
  // Noun for this level: sub-unit types name subdivisions; top-level types name
  // locations. `Noun`/`nounPlural` are capitalization/pluralization variants.
  const noun = level === "sub" ? "sub-unit type" : "unit type";
  const Noun = level === "sub" ? "Sub-unit type" : "Unit type";
  const nounPlural = `${noun}s`;
  const sheetRef = useRef<BottomSheetRef>(null);

  const selected = unitTypes.find((type) => type.id === value);
  // Can't pick until the types have loaded successfully.
  const disabled = isPending || isError;

  const stateClass = error ? "border-error" : "border-border";

  const select = (unitTypeId: string) => {
    onChange(unitTypeId);
    sheetRef.current?.dismiss();
  };

  // Open the create sheet on top (it stacks via stackBehavior="push", so it
  // appears immediately), then close this one behind it. Waiting for the close
  // animation to finish before presenting made the hand-off feel sluggish, and
  // it leaves a single modal open either way — so dismissing the create sheet
  // returns straight to the form rather than back through the picker.
  const requestCreateType = () => {
    onCreateType();
    sheetRef.current?.dismiss();
  };

  return (
    <View className="gap-1.5">
      <Text variant="label" tone="muted">
        {Noun}
      </Text>

      {/* Row so a future "+ add unit type" action can sit beside the field. */}
      <View className="flex-row items-center gap-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Select ${noun}`}
          disabled={disabled}
          onPress={() => sheetRef.current?.present()}
          className={`h-12 flex-1 flex-row items-center rounded-brand-input border bg-surface px-4 ${stateClass} ${
            disabled ? "opacity-60" : "active:opacity-80"
          }`}
        >
          {isPending ? (
            <View className="flex-1 flex-row items-center gap-2">
              <ActivityIndicator size="small" color={colors.textMuted} />
              <Text tone="muted" className="flex-1">
                Loading {nounPlural}…
              </Text>
            </View>
          ) : isError ? (
            <Text tone="error" className="flex-1" numberOfLines={1}>
              Couldn&apos;t load {nounPlural}
            </Text>
          ) : selected ? (
            <Text className="flex-1" numberOfLines={1}>
              {selected.name}
            </Text>
          ) : (
            <Text tone="muted" className="flex-1">
              Select a {noun}
            </Text>
          )}
          <ChevronDown size={20} color={colors.textMuted} />
        </Pressable>
      </View>

      {error ? (
        <Text variant="bodySmall" tone="error">
          {error}
        </Text>
      ) : null}

      <BottomSheet ref={sheetRef}>
        <View className="mb-4 flex-row items-center justify-between gap-3">
          <Text variant="h3">Select a {noun}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Create new ${noun}`}
            onPress={requestCreateType}
            hitSlop={8}
            className="flex-row items-center gap-1 active:opacity-60"
          >
            <Plus size={16} color={colors.primary} />
            <Text
              variant="bodySmall"
              className="font-semibold"
              style={{ color: colors.primary }}
            >
              Create new {noun}
            </Text>
          </Pressable>
        </View>
        <View className="gap-2">
          {unitTypes.map((type) => (
            <SelectableOption
              key={type.id}
              selected={type.id === value}
              onPress={() => select(type.id)}
              title={type.name}
              description={type.description || undefined}
              icon={<UnitTypeIcon size={20} color={colors.primary} />}
            />
          ))}
        </View>
      </BottomSheet>
    </View>
  );
}
