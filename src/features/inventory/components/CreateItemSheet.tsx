import { zodResolver } from "@hookform/resolvers/zod";
import { Package, X } from "lucide-react-native";
import { useImperativeHandle, useRef, type Ref } from "react";
import { Controller, useForm } from "react-hook-form";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BottomSheet, type BottomSheetRef } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Switch } from "@/components/ui/Switch";
import { Text } from "@/components/ui/Text";
import { TextInput } from "@/components/ui/TextInput";
import { useThemeColors } from "@/hooks/useThemeColors";
import { getErrorMessage } from "@/lib/api-error";

import { buildItemPayload } from "../adjustment-payload";
import { useCreateItemMutation } from "../mutations";
import { useUnitsOfMeasureQuery } from "../queries";
import { createItemSchema, type CreateItemInput } from "../schemas";
import type { Item } from "../types";
import { UomPicker } from "./UomPicker";

export interface CreateItemSheetRef {
  present: () => void;
}

export interface CreateItemSheetProps {
  ref?: Ref<CreateItemSheetRef>;
  orgId: string | undefined;
  onCreated: (item: Item) => void;
}

/**
 * Bottom sheet to create a catalog item inline while stocking. Minimal fields:
 * name, tracks-expiration, and an optional default unit chosen from the org's
 * existing units via the shared UomPicker (creation disabled — new units come
 * from the stocking form's picker, which keeps this stack at most two sheets
 * deep even when opened from the ItemPicker).
 */
export function CreateItemSheet({
  ref,
  orgId,
  onCreated,
}: CreateItemSheetProps) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const sheetRef = useRef<BottomSheetRef>(null);
  const createMutation = useCreateItemMutation(orgId);
  const uomsQuery = useUnitsOfMeasureQuery(orgId);
  const createdRef = useRef<Item | null>(null);

  const { control, handleSubmit, formState, reset } = useForm<CreateItemInput>({
    resolver: zodResolver(createItemSchema),
    defaultValues: { name: "", defaultUom: "", tracksExpiration: false },
    mode: "onChange",
  });

  useImperativeHandle(ref, () => ({
    present: () => sheetRef.current?.present(),
  }));

  const submit = () => {
    handleSubmit((values) => {
      createMutation.mutate(buildItemPayload(values), {
        onSuccess: (created) => {
          createdRef.current = created;
          sheetRef.current?.dismiss();
        },
      });
    })();
  };

  const handleDismiss = () => {
    reset({ name: "", defaultUom: "", tracksExpiration: false });
    createMutation.reset();
    const created = createdRef.current;
    createdRef.current = null;
    if (created) onCreated(created);
  };

  const uoms = uomsQuery.data?.results ?? [];

  return (
    <BottomSheet
      ref={sheetRef}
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
            <Text variant="h3">Create item</Text>
            <Text variant="bodySmall" tone="muted">
              Add a new item to your organization&apos;s catalog.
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
              label="Item name"
              icon={<Package size={18} color={colors.textMuted} />}
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={formState.errors.name?.message}
              placeholder="e.g. Gauze 4x4"
              autoCapitalize="words"
              // Deliberately NOT autoFocus (same call as CreateUnitTypeSheet):
              // the keyboard coming up during the sheet's present animation —
              // before its container layout is calculated — leaves gorhom's
              // `interactive` reposition working off stale geometry, and every
              // later show then computes no movement, so the keyboard covers the
              // sheet with no way to shift it. Sheets that let the user tap a
              // field when ready (EditUomSheet) adjust correctly.
              returnKeyType="next"
            />
          )}
        />

        {/* Optional default unit — existing units only, chosen in the picker's
            own sheet so this form stays a fixed height however many units the
            org has. With no units at all there'd be nothing to open, so keep the
            plain hint instead. */}
        <Controller
          control={control}
          name="defaultUom"
          render={({ field: { onChange, value } }) =>
            !uomsQuery.isPending && !uomsQuery.isError && uoms.length === 0 ? (
              <View className="gap-2">
                <Text variant="label" tone="muted">
                  Default unit (optional)
                </Text>
                <Text variant="bodySmall" tone="muted">
                  No units yet — you can pick or add one when you set the
                  quantity.
                </Text>
              </View>
            ) : (
              <UomPicker
                orgId={orgId}
                value={value}
                onChange={onChange}
                unitsOfMeasure={uoms}
                isPending={uomsQuery.isPending}
                isError={uomsQuery.isError}
                label="Default unit (optional)"
                placeholder="No default unit"
                clearable
                clearLabel="No default unit"
                // New units are created from the stocking form's unit picker;
                // offering it here would stack a fourth sheet on the ItemPicker
                // → CreateItemSheet path.
                allowCreate={false}
              />
            )
          }
        />

        {/* Tracks expiration toggle. */}
        <Controller
          control={control}
          name="tracksExpiration"
          render={({ field: { onChange, value } }) => (
            <View className="flex-row items-center justify-between gap-3">
              <View className="flex-1 gap-0.5">
                <Text className="font-semibold">Tracks expiration</Text>
                <Text variant="bodySmall" tone="muted">
                  We&apos;ll ask for an expiration date each time you add this
                  item.
                </Text>
              </View>
              <Switch value={value} onValueChange={onChange} />
            </View>
          )}
        />

        {createMutation.isError ? (
          <Text variant="bodySmall" tone="error">
            {getErrorMessage(createMutation.error)}
          </Text>
        ) : null}

        <Button
          label="Create item"
          onPress={submit}
          loading={createMutation.isPending}
          disabled={!formState.isValid || !orgId}
        />
      </View>
    </BottomSheet>
  );
}
