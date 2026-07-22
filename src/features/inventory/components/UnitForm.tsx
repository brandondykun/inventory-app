import { zodResolver } from "@hookform/resolvers/zod";
import { useRef } from "react";
import { Controller, useForm } from "react-hook-form";
import { Pressable, View } from "react-native";

import { LocationIcon, SubunitIcon } from "@/components/icons";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { TextInput } from "@/components/ui/TextInput";
import { useToast } from "@/components/ui/Toast";
import { useThemeColors } from "@/hooks/useThemeColors";
import { useSubscriptionGate } from "@/features/organizations/use-subscription-gate";

import {
  CreateUnitTypeSheet,
  type CreateUnitTypeSheetRef,
} from "./CreateUnitTypeSheet";
import { UnitTypePicker } from "./UnitTypePicker";
import { useUnitTypesQuery } from "../queries";
import { createLocationSchema, type CreateLocationInput } from "../schemas";
import type { UnitLevel } from "../types";

export interface UnitFormValues {
  name: string;
  unitType: string;
  description?: string;
}

export interface UnitFormProps {
  orgId: string | undefined;
  level: UnitLevel;
  introCopy: string;
  nameLabel: string;
  namePlaceholder: string;
  submitLabel: string;
  submitting: boolean;
  errorMessage?: string | null;
  onSubmit: (values: UnitFormValues) => void;
}

/** Shared unit form: unit-type picker (with inline create), name, description.
 *  Powers both create-location and create-subdivision. */
export function UnitForm({
  orgId,
  level,
  introCopy,
  nameLabel,
  namePlaceholder,
  submitLabel,
  submitting,
  errorMessage,
  onSubmit,
}: UnitFormProps) {
  const colors = useThemeColors();
  const toast = useToast();
  // Name-field icon tracks the unit level: a location pin for top-level units,
  // the subunit folder for subdivisions.
  const NameIcon = level === "top" ? LocationIcon : SubunitIcon;
  // Noun for the picked type: "sub-unit type" for subdivisions, "unit type" for
  // top-level locations.
  const noun = level === "sub" ? "sub-unit type" : "unit type";
  const unitTypesQuery = useUnitTypesQuery(orgId, level);
  const unitTypeSheetRef = useRef<CreateUnitTypeSheetRef>(null);
  const { guard } = useSubscriptionGate();
  const openCreateType = () =>
    guard("unit_types", () => unitTypeSheetRef.current?.present());

  const { control, handleSubmit, formState, setValue } =
    useForm<CreateLocationInput>({
      resolver: zodResolver(createLocationSchema),
      defaultValues: { unitType: "", name: "", description: "" },
      mode: "onChange",
    });

  const handleUnitTypeCreated = (unitType: { id: string }) => {
    setValue("unitType", unitType.id, {
      shouldValidate: true,
      shouldDirty: true,
    });
    toast.show({
      variant: "success",
      message: "Created!",
      size: "micro",
    });
  };

  const submit = handleSubmit((values) => {
    const description = values.description?.trim();
    onSubmit({
      name: values.name.trim(),
      unitType: values.unitType,
      ...(description ? { description } : {}),
    });
  });

  return (
    <>
      <View className="w-full max-w-md gap-6 self-center">
        <Text tone="muted">{introCopy}</Text>

        <View className="gap-4">
          <View className="gap-2">
            <Controller
              control={control}
              name="unitType"
              render={({ field: { onChange, value } }) => (
                <UnitTypePicker
                  level={level}
                  value={value}
                  onChange={onChange}
                  unitTypes={unitTypesQuery.data?.results ?? []}
                  isPending={unitTypesQuery.isPending && !!orgId}
                  isError={unitTypesQuery.isError}
                  error={formState.errors.unitType?.message}
                  onCreateType={openCreateType}
                />
              )}
            />
            <Pressable
              accessibilityRole="button"
              hitSlop={4}
              onPress={openCreateType}
              className="self-start active:opacity-70"
            >
              <Text variant="bodySmall" tone="muted">
                Don&apos;t see the {noun} you need?{" "}
                <Text
                  variant="bodySmall"
                  tone="primary"
                  className="font-semibold"
                >
                  Create a new type
                </Text>
              </Text>
            </Pressable>
          </View>

          <Controller
            control={control}
            name="name"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                label={nameLabel}
                icon={<NameIcon size={16} color={colors.textMuted} />}
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={formState.errors.name?.message}
                placeholder={namePlaceholder}
                autoCapitalize="words"
                returnKeyType="next"
              />
            )}
          />

          <Controller
            control={control}
            name="description"
            render={({ field: { onChange, onBlur, value } }) => (
              <View className="gap-1.5">
                <Text variant="label" tone="muted">
                  Description
                  <Text variant="label" tone="muted" className="opacity-60">
                    {" "}
                    (Optional)
                  </Text>
                </Text>
                <TextInput
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={formState.errors.description?.message}
                  placeholder="What's kept here, or how to find it?"
                  multiline
                  numberOfLines={4}
                />
              </View>
            )}
          />
        </View>

        {errorMessage ? (
          <Text variant="bodySmall" tone="error">
            {errorMessage}
          </Text>
        ) : null}

        <Button
          label={submitLabel}
          onPress={submit}
          loading={submitting}
          disabled={!formState.isValid || !orgId}
        />
      </View>

      <CreateUnitTypeSheet
        ref={unitTypeSheetRef}
        orgId={orgId}
        level={level}
        onCreated={handleUnitTypeCreated}
      />
    </>
  );
}
