import { useRef } from "react";
import {
  Controller,
  type Control,
  type FieldErrors,
  type UseFormSetValue,
} from "react-hook-form";
import { Pressable, View } from "react-native";

import { LocationIcon, SubunitIcon } from "@/components/icons";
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
import type { UnitFormInput } from "../schemas";
import type { UnitLevel } from "../types";

export interface UnitFormFieldsProps {
  orgId: string | undefined;
  level: UnitLevel;
  control: Control<UnitFormInput>;
  errors: FieldErrors<UnitFormInput>;
  setValue: UseFormSetValue<UnitFormInput>;
  nameLabel: string;
  namePlaceholder: string;
}

/**
 * The three fields every unit form edits — unit type, name, description — plus
 * everything the type picker needs to stand on its own: the org's types, the
 * inline create-a-type sheet, and the entitlement gate around it. The owning
 * form supplies `control`/`setValue`, so create (UnitForm) and edit
 * (EditLocationScreen) each keep their own `useForm` and submit affordance.
 */
export function UnitFormFields({
  orgId,
  level,
  control,
  errors,
  setValue,
  nameLabel,
  namePlaceholder,
}: UnitFormFieldsProps) {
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

  return (
    <>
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
                error={errors.unitType?.message}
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
              <Text variant="bodySmall" tone="primary" className="font-semibold">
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
              error={errors.name?.message}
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
                error={errors.description?.message}
                placeholder="What's kept here, or how to find it?"
                multiline
                numberOfLines={4}
              />
            </View>
          )}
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
