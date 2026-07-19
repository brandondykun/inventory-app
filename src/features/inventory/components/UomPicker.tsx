import { ChevronDown, Plus, Ruler } from "lucide-react-native";
import { ActivityIndicator, Pressable, View } from "react-native";

import { BottomSheet, type BottomSheetRef } from "@/components/ui/BottomSheet";
import { SelectableOption } from "@/components/ui/SelectableOption";
import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/hooks/useThemeColors";
import { useSubscriptionGate } from "@/features/organizations/use-subscription-gate";
import { useRef } from "react";

import type { UnitOfMeasure } from "../types";
import { CreateUomSheet, type CreateUomSheetRef } from "./CreateUomSheet";

export interface UomPickerProps {
  orgId: string | undefined;
  value: string;
  onChange: (uomId: string) => void;
  unitsOfMeasure: UnitOfMeasure[];
  isPending: boolean;
  isError: boolean;
  error?: string;
}

/** Unit-of-measure selector: a pressable field opening a themed BottomSheet. */
export function UomPicker({
  orgId,
  value,
  onChange,
  unitsOfMeasure,
  isPending,
  isError,
  error,
}: UomPickerProps) {
  const colors = useThemeColors();
  const { guard } = useSubscriptionGate();
  const sheetRef = useRef<BottomSheetRef>(null);
  const createSheetRef = useRef<CreateUomSheetRef>(null);

  const selected = unitsOfMeasure.find((uom) => uom.id === value);
  const disabled = isPending || isError;
  const stateClass = error ? "border-error" : "border-border";

  // Selecting a unit from the list closes the picker and reports it up.
  const select = (uomId: string) => {
    onChange(uomId);
    sheetRef.current?.dismiss();
  };

  // A freshly created unit is reported up, but the picker was already dismissed
  // in `openCreate`. Dismissing it a second time here would leave the modal
  // stuck in gorhom's "dismissing" status (its node is unmounted, so the close
  // never completes), which then blocks it from ever reopening — so don't.
  const handleCreated = (uomId: string) => onChange(uomId);

  // Present the create sheet on top (gorhom stacks it via stackBehavior="push",
  // so it opens immediately), then close the picker behind it. That leaves a
  // single modal open, so dismissing the create sheet returns straight to the
  // form rather than back through the picker.
  const openCreate = () =>
    guard("units_of_measure", () => {
      createSheetRef.current?.present();
      sheetRef.current?.dismiss();
    });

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

      <BottomSheet ref={sheetRef}>
        <View className="mb-4 flex-row items-center justify-between gap-3">
          <Text variant="h3">Select a unit</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Create new unit"
            onPress={openCreate}
            hitSlop={8}
            className="flex-row items-center gap-1 active:opacity-60"
          >
            <Plus size={16} color={colors.primary} />
            <Text
              variant="bodySmall"
              className="font-semibold"
              style={{ color: colors.primary }}
            >
              Create new unit
            </Text>
          </Pressable>
        </View>
        <View className="gap-2">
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
      </BottomSheet>

      {/* Opened on top when "Create new unit" is tapped; the picker then closes
          behind it, so only this sheet is left to dismiss. */}
      <CreateUomSheet
        ref={createSheetRef}
        orgId={orgId}
        onCreated={(uom) => handleCreated(uom.id)}
      />
    </View>
  );
}
