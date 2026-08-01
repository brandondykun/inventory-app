import { zodResolver } from "@hookform/resolvers/zod";
import { Trash2, X } from "lucide-react-native";
import { useImperativeHandle, useRef, useState, type Ref } from "react";
import { Controller, useForm } from "react-hook-form";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { TitleIcon } from "@/components/icons";
import { BottomSheet, type BottomSheetRef } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { TextInput } from "@/components/ui/TextInput";
import { useToast } from "@/components/ui/Toast";
import { useThemeColors } from "@/hooks/useThemeColors";
import { getErrorMessage, getFieldErrors } from "@/lib/api-error";

import { useDeleteTitleMutation, useUpdateTitleMutation } from "../mutations";
import { titleSchema, type TitleInput } from "../schemas";
import type { MemberTitle } from "../types";

export interface EditTitleSheetRef {
  present: (title: MemberTitle) => void;
}

export interface EditTitleSheetProps {
  ref?: Ref<EditTitleSheetRef>;
  orgId: string | undefined;
}

/**
 * Edit a title inline: rename it, or delete it via a Delete button that swaps
 * the sheet content in place to a confirm step (Cancel / Delete). Web-safe: no
 * `Alert.alert`.
 *
 * Neither action is plan-gated — the backend deliberately exempts update and
 * delete from the title cap so an over-limit org can still rename and prune.
 */
export function EditTitleSheet({ ref, orgId }: EditTitleSheetProps) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const sheetRef = useRef<BottomSheetRef>(null);
  const [title, setTitle] = useState<MemberTitle | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const updateMutation = useUpdateTitleMutation(orgId);
  const deleteMutation = useDeleteTitleMutation(orgId);

  const { control, handleSubmit, formState, reset, setError } =
    useForm<TitleInput>({
      resolver: zodResolver(titleSchema),
      defaultValues: { name: "" },
      mode: "onChange",
    });

  useImperativeHandle(ref, () => ({
    present: (next: MemberTitle) => {
      setTitle(next);
      setConfirming(false);
      setSubmitError(null);
      setDeleteError(null);
      updateMutation.reset();
      deleteMutation.reset();
      reset({ name: next.name });
      sheetRef.current?.present();
    },
  }));

  const submit = () => {
    handleSubmit((values) => {
      if (!title) return;
      setSubmitError(null);
      updateMutation.mutate(
        { id: title.id, payload: { name: values.name.trim() } },
        {
          onSuccess: () => {
            sheetRef.current?.dismiss();
            toast.show({ variant: "success", message: "Saved", size: "micro" });
          },
          onError: (error) => {
            const message = getFieldErrors(error).name;
            if (message) setError("name", { message });
            else setSubmitError(getErrorMessage(error));
          },
        },
      );
    })();
  };

  const onConfirmDelete = () => {
    if (!title) return;
    setDeleteError(null);
    deleteMutation.mutate(title.id, {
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
            Delete this title?
          </Text>
          <Text tone="muted">
            It will be removed from every member who holds it. This can’t be
            undone.
          </Text>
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
              <Text variant="h3">Edit title</Text>
              <Text variant="bodySmall" tone="muted">
                Rename it, or delete it entirely.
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
                label="Title name"
                icon={<TitleIcon size={18} color={colors.textMuted} />}
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={formState.errors.name?.message}
                placeholder="e.g. Paramedic"
                autoCapitalize="words"
                returnKeyType="done"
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
            label="Delete title"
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
