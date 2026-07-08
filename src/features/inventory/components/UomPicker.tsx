import { ChevronDown, Plus, Ruler } from "lucide-react-native";
import { ActivityIndicator, Pressable, View } from "react-native";

import { BottomSheet, type BottomSheetRef } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { SelectableOption } from "@/components/ui/SelectableOption";
import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/hooks/useThemeColors";
import { useRef } from "react";

import type { UnitOfMeasure } from "../types";

export interface UomPickerProps {
  value: string;
  onChange: (uomId: string) => void;
  unitsOfMeasure: UnitOfMeasure[];
  isPending: boolean;
  isError: boolean;
  error?: string;
  onCreateUom: () => void;
}

/** Unit-of-measure selector: a pressable field opening a themed BottomSheet. */
export function UomPicker({
  value,
  onChange,
  unitsOfMeasure,
  isPending,
  isError,
  error,
  onCreateUom,
}: UomPickerProps) {
  const colors = useThemeColors();
  const sheetRef = useRef<BottomSheetRef>(null);
  const requestCreateRef = useRef(false);

  const selected = unitsOfMeasure.find((uom) => uom.id === value);
  const disabled = isPending || isError;
  const stateClass = error ? "border-error" : "border-border";

  const select = (uomId: string) => {
    onChange(uomId);
    sheetRef.current?.dismiss();
  };

  const requestCreate = () => {
    requestCreateRef.current = true;
    sheetRef.current?.dismiss();
  };

  const handleDismiss = () => {
    if (requestCreateRef.current) {
      requestCreateRef.current = false;
      onCreateUom();
    }
  };

  const label = selected
    ? selected.abbreviation
      ? `${selected.name} (${selected.abbreviation})`
      : selected.name
    : null;

  return (
    <View className="gap-1.5">
      <Text variant="label" tone="muted">
        Unit
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Select unit of measure"
        disabled={disabled}
        onPress={() => sheetRef.current?.present()}
        className={`h-12 flex-row items-center rounded-brand-input border bg-surface px-4 ${stateClass} ${
          disabled ? "opacity-60" : "active:opacity-80"
        }`}
      >
        {isPending ? (
          <View className="flex-1 flex-row items-center gap-2">
            <ActivityIndicator size="small" color={colors.textMuted} />
            <Text tone="muted" className="flex-1">
              Loading units…
            </Text>
          </View>
        ) : isError ? (
          <Text tone="error" className="flex-1" numberOfLines={1}>
            Couldn&apos;t load units
          </Text>
        ) : label ? (
          <Text className="flex-1" numberOfLines={1}>
            {label}
          </Text>
        ) : (
          <Text tone="muted" className="flex-1">
            Select a unit
          </Text>
        )}
        <ChevronDown size={20} color={colors.textMuted} />
      </Pressable>

      {error ? (
        <Text variant="bodySmall" tone="error">
          {error}
        </Text>
      ) : null}

      <BottomSheet ref={sheetRef} onDismiss={handleDismiss}>
        <Text variant="h3" className="mb-4">
          Select a unit
        </Text>
        <View className="mb-4 gap-2">
          {unitsOfMeasure.map((uom) => (
            <SelectableOption
              key={uom.id}
              selected={uom.id === value}
              onPress={() => select(uom.id)}
              title={uom.name}
              description={uom.abbreviation || undefined}
              icon={<Ruler size={20} color={colors.primary} />}
            />
          ))}
        </View>
        <Button
          label="Create new unit"
          variant="secondary"
          icon={<Plus size={18} color={colors.textMain} />}
          onPress={requestCreate}
        />
      </BottomSheet>
    </View>
  );
}
