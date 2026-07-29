import { zodResolver } from "@hookform/resolvers/zod";
import { X } from "lucide-react-native";
import { useImperativeHandle, useRef, type Ref } from "react";
import { Controller, useForm } from "react-hook-form";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { UnitTypeIcon } from "@/components/icons";
import { BottomSheet, type BottomSheetRef } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Callout } from "@/components/ui/Callout";
import { Text } from "@/components/ui/Text";
import { TextInput } from "@/components/ui/TextInput";
import { useThemeColors } from "@/hooks/useThemeColors";
import { getErrorMessage } from "@/lib/api-error";

import { useCreateUnitTypeMutation } from "../mutations";
import { createUnitTypeSchema, type CreateUnitTypeInput } from "../schemas";
import type { UnitLevel, UnitType } from "../types";

/** Imperative handle — present the sheet from the parent. */
export interface CreateUnitTypeSheetRef {
  present: () => void;
}

export interface CreateUnitTypeSheetProps {
  ref?: Ref<CreateUnitTypeSheetRef>;
  orgId: string | undefined;
  /** Level the new type is created at — inherited from the flow's picker. */
  level: UnitLevel;
  /**
   * Called with the created type after the sheet has fully closed — so the
   * parent can auto-select it and toast without the toast rendering behind the
   * (still-open) sheet.
   */
  onCreated: (unitType: UnitType) => void;
}

/**
 * Bottom sheet for creating a unit type inline while adding a location. Submits
 * through its own mutation; errors render in-sheet (toasts don't render reliably
 * over a bottom sheet), and success is reported to the parent on dismiss.
 */
export function CreateUnitTypeSheet({
  ref,
  orgId,
  level,
  onCreated,
}: CreateUnitTypeSheetProps) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  // Noun for this level: "sub-unit type" names a subdivision, "location type"
  // names a top-level location. `Noun` is the sentence-start capitalization.
  const noun = level === "sub" ? "sub-unit type" : "location type";
  const Noun = level === "sub" ? "Sub-unit type" : "Location type";
  const sheetRef = useRef<BottomSheetRef>(null);
  const createMutation = useCreateUnitTypeMutation(orgId);
  // Holds the created type between submit-success and the close animation
  // finishing, so `onCreated` fires only once the sheet is gone.
  const createdRef = useRef<UnitType | null>(null);

  const { control, handleSubmit, formState, reset } =
    useForm<CreateUnitTypeInput>({
      resolver: zodResolver(createUnitTypeSchema),
      defaultValues: { name: "", description: "" },
      mode: "onChange",
    });

  useImperativeHandle(ref, () => ({
    present: () => sheetRef.current?.present(),
  }));

  // Invoke handleSubmit from the event handler (not at render) so the closure
  // that reads the sheet ref isn't created during render.
  const submit = () => {
    handleSubmit((values) => {
      const description = values.description?.trim();
      createMutation.mutate(
        {
          name: values.name.trim(),
          level,
          // Omit an empty description rather than sending "".
          ...(description ? { description } : {}),
        },
        {
          onSuccess: (created) => {
            createdRef.current = created;
            sheetRef.current?.dismiss();
          },
        },
      );
    })();
  };

  // Runs after the sheet is fully closed (manual close or post-success). Reset
  // form + mutation for a clean next open, then report a successful create.
  const handleDismiss = () => {
    reset({ name: "", description: "" });
    createMutation.reset();
    const created = createdRef.current;
    createdRef.current = null;
    if (created) onCreated(created);
  };

  return (
    <BottomSheet
      ref={sheetRef}
      // Scrollable + capped at the safe area (matching CreateItemSheet): this
      // form is tall enough that the keyboard would otherwise strand the submit
      // button off-screen with no way to reach it. The scroll view also carries
      // `keyboardShouldPersistTaps="handled"`, so a tap anywhere in the sheet
      // that isn't an input dismisses the keyboard — a plain BottomSheetView
      // has no way to blur a focused field.
      scrollable
      topInset={insets.top}
      // Stack on top of the unit-type picker rather than replacing it, so this
      // sheet can open while the picker closes behind it (matching
      // CreateItemSheet / CreateUomSheet).
      stackBehavior="push"
      onDismiss={handleDismiss}
      keyboardBehavior="interactive"
      keyboardBlurBehavior="restore"
      android_keyboardInputMode="adjustResize"
    >
      <View className="gap-4">
        <View className="flex-row items-start justify-between gap-3">
          <View className="flex-1 gap-1">
            <Text variant="h3">Create {noun}</Text>
            <Text variant="bodySmall" tone="muted">
              {level === "top"
                ? "This type will be available for top-level locations."
                : "This type will be available for subdivisions."}
            </Text>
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

        <Controller
          control={control}
          name="name"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              bottomSheet
              label={`${Noun} name`}
              icon={<UnitTypeIcon size={18} color={colors.textMuted} />}
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={formState.errors.name?.message}
              placeholder={level === "sub" ? "e.g. Shelf" : "e.g. Warehouse"}
              autoCapitalize="words"
              // Deliberately NOT autoFocus: the keyboard opening with the sheet
              // covered the lower half of the form (including the submit button)
              // before the user had seen it. They tap a field when ready.
              returnKeyType="next"
            />
          )}
        />

        <Controller
          control={control}
          name="description"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              bottomSheet
              label="Description (optional)"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={formState.errors.description?.message}
              placeholder="What kind of location is this?"
              multiline
              numberOfLines={3}
            />
          )}
        />

        {/* Ownership note (matches the mockup): types are org-wide. */}
        <Callout>
          This {noun} will be available to all members in your organization.
        </Callout>

        {createMutation.isError ? (
          <Text variant="bodySmall" tone="error">
            {getErrorMessage(createMutation.error)}
          </Text>
        ) : null}

        <Button
          label={`Add ${noun}`}
          onPress={submit}
          loading={createMutation.isPending}
          disabled={!formState.isValid || !orgId}
        />
      </View>
    </BottomSheet>
  );
}
