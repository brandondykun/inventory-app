import { zodResolver } from "@hookform/resolvers/zod";
import { Ruler, X } from "lucide-react-native";
import { useImperativeHandle, useRef, type Ref } from "react";
import { Controller, useForm } from "react-hook-form";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BottomSheet, type BottomSheetRef } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { TextInput } from "@/components/ui/TextInput";
import { useToast } from "@/components/ui/Toast";
import { useThemeColors } from "@/hooks/useThemeColors";
import { getErrorMessage } from "@/lib/api-error";

import { useCreateUnitOfMeasureMutation } from "../mutations";
import { createUomSchema, type CreateUomInput } from "../schemas";
import type { UnitOfMeasure } from "../types";

export interface CreateUomSheetRef {
  present: () => void;
}

export interface CreateUomSheetProps {
  ref?: Ref<CreateUomSheetRef>;
  orgId: string | undefined;
  onCreated: (uom: UnitOfMeasure) => void;
}

/** Bottom sheet to create a unit of measure inline. */
export function CreateUomSheet({ ref, orgId, onCreated }: CreateUomSheetProps) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const sheetRef = useRef<BottomSheetRef>(null);
  const createMutation = useCreateUnitOfMeasureMutation(orgId);
  const createdRef = useRef<UnitOfMeasure | null>(null);

  const { control, handleSubmit, formState, reset } = useForm<CreateUomInput>({
    resolver: zodResolver(createUomSchema),
    defaultValues: { name: "", abbreviation: "" },
    mode: "onChange",
  });

  useImperativeHandle(ref, () => ({
    present: () => sheetRef.current?.present(),
  }));

  const submit = () => {
    handleSubmit((values) => {
      const abbreviation = values.abbreviation?.trim();
      createMutation.mutate(
        {
          name: values.name.trim(),
          ...(abbreviation ? { abbreviation } : {}),
        },
        {
          onSuccess: (created) => {
            createdRef.current = created;
            sheetRef.current?.dismiss();
            toast.show({
              variant: "success",
              message: "Created!",
              size: "micro",
            });
          },
        },
      );
    })();
  };

  const handleDismiss = () => {
    reset({ name: "", abbreviation: "" });
    createMutation.reset();
    const created = createdRef.current;
    createdRef.current = null;
    if (created) onCreated(created);
  };

  return (
    <BottomSheet
      ref={sheetRef}
      // Scrollable so a tap anywhere in the sheet that isn't an input dismisses
      // the keyboard — the scroll view carries `keyboardShouldPersistTaps=
      // "handled"`, while a plain BottomSheetView can't blur a focused field.
      scrollable
      topInset={insets.top}
      stackBehavior="push"
      onDismiss={handleDismiss}
      keyboardBehavior="interactive"
      keyboardBlurBehavior="restore"
      android_keyboardInputMode="adjustResize"
    >
      <View className="gap-4">
        <View className="flex-row items-start justify-between gap-3">
          <View className="flex-1 gap-1">
            <Text variant="h3">Create Unit of Measure</Text>
            <Text variant="bodySmall" tone="muted">
              How this item&apos;s quantity is counted (each, box, case…).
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
              label="Unit name"
              icon={<Ruler size={18} color={colors.textMuted} />}
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={formState.errors.name?.message}
              placeholder="e.g. Each, Box, Case"
              autoCapitalize="words"
              // Deliberately NOT autoFocus (same call as CreateItemSheet /
              // CreateUnitTypeSheet): the keyboard coming up during the sheet's
              // present animation — before its container layout is calculated —
              // leaves gorhom's `interactive` reposition working off stale
              // geometry, and every later show then computes no movement, so the
              // keyboard covers the sheet with no way to shift it.
              returnKeyType="next"
            />
          )}
        />

        <Controller
          control={control}
          name="abbreviation"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              bottomSheet
              label="Abbreviation (optional)"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={formState.errors.abbreviation?.message}
              placeholder="e.g. ea, bx"
              autoCapitalize="none"
            />
          )}
        />

        {createMutation.isError ? (
          <Text variant="bodySmall" tone="error">
            {getErrorMessage(createMutation.error)}
          </Text>
        ) : null}

        <Button
          label="Add unit"
          onPress={submit}
          loading={createMutation.isPending}
          disabled={!formState.isValid || !orgId}
        />
      </View>
    </BottomSheet>
  );
}
