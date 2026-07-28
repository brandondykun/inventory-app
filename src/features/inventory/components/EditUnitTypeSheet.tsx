import { zodResolver } from "@hookform/resolvers/zod";
import { Trash2, X } from "lucide-react-native";
import { useImperativeHandle, useRef, useState, type Ref } from "react";
import { Controller, useForm } from "react-hook-form";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { UnitTypeIcon } from "@/components/icons";
import { BottomSheet, type BottomSheetRef } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { TextInput } from "@/components/ui/TextInput";
import { useToast } from "@/components/ui/Toast";
import { useThemeColors } from "@/hooks/useThemeColors";
import { getErrorMessage, getFieldErrors } from "@/lib/api-error";

import {
  useDeleteUnitTypeMutation,
  useUpdateUnitTypeMutation,
} from "../mutations";
import { createUnitTypeSchema, type CreateUnitTypeInput } from "../schemas";
import type { UnitLevel, UnitType } from "../types";
import { unitTypeDeleteWarning } from "../unit-type-delete-copy";

export interface EditUnitTypeSheetRef {
  present: (unitType: UnitType) => void;
}

export interface EditUnitTypeSheetProps {
  ref?: Ref<EditUnitTypeSheetRef>;
  orgId: string | undefined;
  /** Level of the types this sheet edits — drives the level-specific copy. */
  level: UnitLevel;
}

// Maps API validation keys to form fields (e.g. duplicate-name 400 -> name).
const FIELD_MAP: Record<string, keyof CreateUnitTypeInput> = {
  name: "name",
  description: "description",
};

/**
 * Edit a unit type inline. Pre-fills name/description from the presented type,
 * PATCHes changed fields, and maps 400 field errors back onto the form. A Delete
 * button swaps the sheet content in place to a guard-aware confirm (Cancel /
 * Delete), surfacing the 409 "still assigned to N unit(s)" message inline.
 * Web-safe: no Alert.alert.
 */
export function EditUnitTypeSheet({
  ref,
  orgId,
  level,
}: EditUnitTypeSheetProps) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  // Noun for this level: "sub-unit type" names a subdivision, "location type"
  // names a top-level location. `Noun` is the sentence-start capitalization.
  const noun = level === "sub" ? "sub-unit type" : "location type";
  const Noun = level === "sub" ? "Sub-unit type" : "Location type";
  const sheetRef = useRef<BottomSheetRef>(null);
  const [unitType, setUnitType] = useState<UnitType | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const updateMutation = useUpdateUnitTypeMutation(orgId);
  const deleteMutation = useDeleteUnitTypeMutation(orgId);

  const { control, handleSubmit, formState, reset, setError } =
    useForm<CreateUnitTypeInput>({
      resolver: zodResolver(createUnitTypeSchema),
      defaultValues: { name: "", description: "" },
      mode: "onChange",
    });

  useImperativeHandle(ref, () => ({
    present: (next: UnitType) => {
      setUnitType(next);
      setConfirming(false);
      setSubmitError(null);
      setDeleteError(null);
      updateMutation.reset();
      deleteMutation.reset();
      reset({ name: next.name, description: next.description ?? "" });
      sheetRef.current?.present();
    },
  }));

  const submit = () => {
    handleSubmit((values) => {
      if (!unitType) return;
      setSubmitError(null);
      const description = values.description?.trim() ?? "";
      updateMutation.mutate(
        { id: unitType.id, payload: { name: values.name.trim(), description } },
        {
          onSuccess: () => {
            sheetRef.current?.dismiss();
            toast.show({ variant: "success", message: "Saved", size: "micro" });
          },
          onError: (error) => {
            const fieldErrors = getFieldErrors(error);
            let mapped = false;
            for (const [apiField, message] of Object.entries(fieldErrors)) {
              const formField = FIELD_MAP[apiField];
              if (formField) {
                setError(formField, { message });
                mapped = true;
              }
            }
            if (!mapped) setSubmitError(getErrorMessage(error));
          },
        },
      );
    })();
  };

  const onConfirmDelete = () => {
    if (!unitType) return;
    setDeleteError(null);
    deleteMutation.mutate(unitType.id, {
      onSuccess: () => {
        sheetRef.current?.dismiss();
        toast.show({ variant: "success", message: "Deleted", size: "micro" });
      },
      onError: (error) => setDeleteError(getErrorMessage(error)),
    });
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
      keyboardBehavior="interactive"
      keyboardBlurBehavior="restore"
      android_keyboardInputMode="adjustResize"
    >
      {confirming ? (
        <View className="gap-4">
          <Text variant="title" className="font-semibold">
            Delete this {noun}?
          </Text>
          <Text tone="muted">{unitTypeDeleteWarning(noun)}</Text>
          {deleteError ? (
            <Text variant="bodySmall" tone="error">
              {deleteError}
            </Text>
          ) : null}
          <View className="flex-row gap-3">
            <View className="flex-1">
              <Button
                label="Cancel"
                variant="tonal"
                onPress={() => setConfirming(false)}
                disabled={deleteMutation.isPending}
              />
            </View>
            <View className="flex-1">
              <Button
                label="Delete"
                variant="danger"
                onPress={onConfirmDelete}
                loading={deleteMutation.isPending}
              />
            </View>
          </View>
        </View>
      ) : (
        <View className="gap-4">
          <View className="flex-row items-start justify-between gap-3">
            <View className="flex-1 gap-1">
              <Text variant="h3">Edit {noun}</Text>
              <Text variant="bodySmall" tone="muted">
                Rename it or update its description.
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

          {submitError ? (
            <Text variant="bodySmall" tone="error">
              {submitError}
            </Text>
          ) : null}

          <Button
            label="Save changes"
            onPress={submit}
            loading={updateMutation.isPending}
            disabled={!formState.isValid || !orgId}
          />

          <Button
            label={`Delete ${noun}`}
            variant="danger"
            icon={<Trash2 size={18} color={colors.error} />}
            onPress={() => {
              setDeleteError(null);
              setConfirming(true);
            }}
          />
        </View>
      )}
    </BottomSheet>
  );
}
