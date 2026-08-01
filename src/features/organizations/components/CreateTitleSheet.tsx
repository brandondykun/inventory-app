import { zodResolver } from "@hookform/resolvers/zod";
import { X } from "lucide-react-native";
import { useImperativeHandle, useRef, useState, type Ref } from "react";
import { Controller, useForm } from "react-hook-form";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { TitleIcon } from "@/components/icons";
import { BottomSheet, type BottomSheetRef } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Callout } from "@/components/ui/Callout";
import { Text } from "@/components/ui/Text";
import { TextInput } from "@/components/ui/TextInput";
import { useToast } from "@/components/ui/Toast";
import { useThemeColors } from "@/hooks/useThemeColors";
import { getErrorMessage, getFieldErrors } from "@/lib/api-error";

import { useCreateTitleMutation } from "../mutations";
import { titleSchema, type TitleInput } from "../schemas";

/** Imperative handle — present the sheet from the parent. */
export interface CreateTitleSheetRef {
  present: () => void;
}

export interface CreateTitleSheetProps {
  ref?: Ref<CreateTitleSheetRef>;
  orgId: string | undefined;
}

/**
 * Bottom sheet for adding a title. The list refreshes off the mutation's cache
 * invalidation, so there's no `onCreated` for the parent to thread.
 *
 * Errors render in-sheet (toasts don't render reliably over a bottom sheet): a
 * duplicate-name 400 maps back onto the field, and anything unmapped — the plan
 * cap, a 403, a network failure — shows above the button.
 */
export function CreateTitleSheet({ ref, orgId }: CreateTitleSheetProps) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const sheetRef = useRef<BottomSheetRef>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const createMutation = useCreateTitleMutation(orgId);

  const { control, handleSubmit, formState, reset, setError } =
    useForm<TitleInput>({
      resolver: zodResolver(titleSchema),
      defaultValues: { name: "" },
      mode: "onChange",
    });

  useImperativeHandle(ref, () => ({
    present: () => sheetRef.current?.present(),
  }));

  // Invoke handleSubmit from the event handler (not at render) so the closure
  // that reads the sheet ref isn't created during render.
  const submit = () => {
    handleSubmit((values) => {
      setSubmitError(null);
      createMutation.mutate(
        { name: values.name.trim() },
        {
          onSuccess: () => {
            sheetRef.current?.dismiss();
            toast.show({ variant: "success", message: "Added", size: "micro" });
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

  // Runs after the sheet is fully closed (manual close or post-success), so the
  // next open starts clean.
  const handleDismiss = () => {
    reset({ name: "" });
    createMutation.reset();
    setSubmitError(null);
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
            <Text variant="h3">Add title</Text>
            <Text variant="bodySmall" tone="muted">
              A label members can hold, like “EMT” or “Paramedic”.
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

        <Callout>
          Titles are descriptive only — they don’t grant any permissions.
        </Callout>

        {submitError ? (
          <Text variant="bodySmall" tone="error">
            {submitError}
          </Text>
        ) : null}

        <Button
          label="Add title"
          onPress={submit}
          loading={createMutation.isPending}
          disabled={!formState.isValid || !orgId}
        />
      </View>
    </BottomSheet>
  );
}
