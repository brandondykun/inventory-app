import { Ban, ChevronDown, Plus, Ruler } from "lucide-react-native";
import { ActivityIndicator, Keyboard, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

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
  /** Field label above the control. Defaults to "Unit". */
  label?: string;
  /** Placeholder shown when nothing is selected. Defaults to "Select a unit". */
  placeholder?: string;
  /**
   * Offer "Create new unit" in the sheet header. Turn off where a fourth stacked
   * sheet would be one too many (e.g. inside CreateItemSheet, itself often
   * opened from the ItemPicker sheet) and the unit is optional anyway.
   */
  allowCreate?: boolean;
  /**
   * Add a leading "none" row that clears the selection. For optional fields —
   * without it there's no way back to an empty value once one is picked.
   */
  clearable?: boolean;
  /** Title of the clear row. Defaults to "No unit". */
  clearLabel?: string;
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
  label: fieldLabel = "Unit",
  placeholder = "Select a unit",
  allowCreate = true,
  clearable = false,
  clearLabel = "No unit",
}: UomPickerProps) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const { guard } = useSubscriptionGate();
  const sheetRef = useRef<BottomSheetRef>(null);
  const createSheetRef = useRef<CreateUomSheetRef>(null);

  const selected = unitsOfMeasure.find((uom) => uom.id === value);
  const disabled = isPending || isError;
  const stateClass = error ? "border-error" : "border-border";

  // Drop the keyboard before presenting. Tapping this field doesn't blur a
  // focused TextInput, so when the picker is opened from a form that autofocuses
  // one (CreateItemSheet), the sheet would otherwise open into a viewport the
  // keyboard already owns — covering the options with no way to reach them.
  const open = () => {
    Keyboard.dismiss();
    sheetRef.current?.present();
  };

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
        {fieldLabel}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Select unit of measure"
        disabled={disabled}
        onPress={open}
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
            {placeholder}
          </Text>
        )}
        <ChevronDown size={20} color={colors.textMuted} />
      </Pressable>

      {error ? (
        <Text variant="bodySmall" tone="error">
          {error}
        </Text>
      ) : null}

      {/* `push` rather than gorhom's default `switch`: this picker can be opened
          from inside another sheet (e.g. CreateItemSheet), and switching would
          slide that sheet away instead of stacking on top of it. With no sheet
          below, push and switch behave identically.

          Scrollable + capped at the safe area (matching CreateItemSheet /
          CreateUnitTypeSheet): the unit list grows with the org, and a plain
          BottomSheetView auto-sizes past the screen and clips the overflow with
          no way to scroll to it. */}
      <BottomSheet
        ref={sheetRef}
        stackBehavior="push"
        scrollable
        topInset={insets.top}
      >
        <View className="mb-4 flex-row items-center justify-between gap-3">
          <Text variant="h3">Select a unit</Text>
          {allowCreate ? (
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
          ) : null}
        </View>
        <View className="gap-2">
          {clearable ? (
            <SelectableOption
              selected={value === ""}
              onPress={() => select("")}
              title={clearLabel}
              icon={<Ban size={20} color={colors.primary} />}
            />
          ) : null}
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
          behind it, so only this sheet is left to dismiss. Not mounted at all
          when creation is turned off. */}
      {allowCreate ? (
        <CreateUomSheet
          ref={createSheetRef}
          orgId={orgId}
          onCreated={(uom) => handleCreated(uom.id)}
        />
      ) : null}
    </View>
  );
}
