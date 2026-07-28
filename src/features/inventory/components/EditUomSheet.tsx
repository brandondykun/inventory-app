import { zodResolver } from "@hookform/resolvers/zod";
import { Ruler, Trash2, X } from "lucide-react-native";
import {
  useImperativeHandle,
  useRef,
  useState,
  type Ref,
} from "react";
import { Controller, useForm } from "react-hook-form";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BottomSheet, type BottomSheetRef } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { TextInput } from "@/components/ui/TextInput";
import { useToast } from "@/components/ui/Toast";
import { useThemeColors } from "@/hooks/useThemeColors";
import { getErrorMessage, getFieldErrors } from "@/lib/api-error";

import {
  useDeleteUnitOfMeasureMutation,
  useUpdateUnitOfMeasureMutation,
} from "../mutations";
import { createUomSchema, type CreateUomInput } from "../schemas";
import type { UnitOfMeasure } from "../types";
import { UOM_DELETE_WARNING } from "../uom-delete-copy";

export interface EditUomSheetRef {
  present: (uom: UnitOfMeasure) => void;
}

export interface EditUomSheetProps {
  ref?: Ref<EditUomSheetRef>;
  orgId: string | undefined;
}

// Maps API validation keys to form fields (e.g. duplicate-name 400 -> name).
const FIELD_MAP: Record<string, keyof CreateUomInput> = {
  name: "name",
  abbreviation: "abbreviation",
};

/**
 * Edit a unit of measure inline. Pre-fills name/abbreviation from the presented
 * UOM, PATCHes changed fields, and maps 400 field errors back onto the form. A
 * Delete button swaps the sheet content in place to a guard-aware confirm
 * (Cancel / Delete), surfacing the 409 "still in use" message inline. Web-safe:
 * no Alert.alert.
 */
export function EditUomSheet({ ref, orgId }: EditUomSheetProps) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const sheetRef = useRef<BottomSheetRef>(null);
  const [uom, setUom] = useState<UnitOfMeasure | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const updateMutation = useUpdateUnitOfMeasureMutation(orgId);
  const deleteMutation = useDeleteUnitOfMeasureMutation(orgId);

  const { control, handleSubmit, formState, reset, setError } =
    useForm<CreateUomInput>({
      resolver: zodResolver(createUomSchema),
      defaultValues: { name: "", abbreviation: "" },
      mode: "onChange",
    });

  useImperativeHandle(ref, () => ({
    present: (next: UnitOfMeasure) => {
      setUom(next);
      setConfirming(false);
      setSubmitError(null);
      setDeleteError(null);
      updateMutation.reset();
      deleteMutation.reset();
      reset({ name: next.name, abbreviation: next.abbreviation ?? "" });
      sheetRef.current?.present();
    },
  }));

  const submit = () => {
    handleSubmit((values) => {
      if (!uom) return;
      setSubmitError(null);
      const abbreviation = values.abbreviation?.trim() ?? "";
      updateMutation.mutate(
        { id: uom.id, payload: { name: values.name.trim(), abbreviation } },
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
    if (!uom) return;
    setDeleteError(null);
    deleteMutation.mutate(uom.id, {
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
            Delete this unit of measure?
          </Text>
          <Text tone="muted">{UOM_DELETE_WARNING}</Text>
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
              <Text variant="h3">Edit Unit of Measure</Text>
              <Text variant="bodySmall" tone="muted">
                Rename it or update its abbreviation.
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
            label="Delete unit"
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
