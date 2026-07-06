import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "expo-router";
import { MapPin } from "lucide-react-native";
import { useRef } from "react";
import { Controller, useForm } from "react-hook-form";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { TextInput } from "@/components/ui/TextInput";
import { useToast } from "@/components/ui/Toast";
import { useActiveOrganization } from "@/features/organizations/hooks";
import { useThemeColors } from "@/hooks/useThemeColors";
import { getErrorMessage } from "@/lib/api-error";

import {
  CreateUnitTypeSheet,
  type CreateUnitTypeSheetRef,
} from "../components/CreateUnitTypeSheet";
import { UnitTypePicker } from "../components/UnitTypePicker";
import { useCreateInventoryUnitMutation } from "../mutations";
import { useUnitTypesQuery } from "../queries";
import { createLocationSchema, type CreateLocationInput } from "../schemas";

/**
 * Create-location form: pick a unit type, name the location, optionally
 * describe it. On success it invalidates the units list (so the new location
 * appears on the Inventory screen), pops back, and toasts. The native header +
 * back button come from the Inventory tab's Stack navigator.
 */
export function CreateLocationScreen() {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();
  const { orgId } = useActiveOrganization();
  const unitTypesQuery = useUnitTypesQuery(orgId);
  const createMutation = useCreateInventoryUnitMutation(orgId);

  const unitTypeSheetRef = useRef<CreateUnitTypeSheetRef>(null);

  const { control, handleSubmit, formState, setValue } =
    useForm<CreateLocationInput>({
      resolver: zodResolver(createLocationSchema),
      defaultValues: { unitType: "", name: "", description: "" },
      // Keep the submit button's enabled state in sync as the user edits.
      mode: "onChange",
    });

  // A type created in the sheet is inserted into the cached list by the
  // mutation, so it's already a picker option here; select it and confirm.
  const handleUnitTypeCreated = (unitType: { id: string }) => {
    setValue("unitType", unitType.id, {
      shouldValidate: true,
      shouldDirty: true,
    });
    toast.show({
      variant: "success",
      title: "Success",
      message: "Unit type created",
    });
  };

  const onSubmit = handleSubmit((values) => {
    const description = values.description?.trim();
    createMutation.mutate(
      {
        name: values.name.trim(),
        unit_type: values.unitType,
        // Omit an empty description rather than sending "".
        ...(description ? { description } : {}),
      },
      {
        onSuccess: () => {
          toast.show({
            variant: "success",
            title: "Success",
            message: "Location created",
          });
          // Back to the Inventory list, which refetches via the invalidation.
          if (router.canGoBack()) router.back();
          else router.replace("/");
        },
      },
    );
  });

  return (
    <View className="flex-1 bg-background">
      <ScrollView
        className="flex-1"
        contentContainerClassName="flex-grow px-6 pb-8 pt-6"
        contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        <View className="w-full max-w-md gap-6 self-center">
          <Text tone="muted">
            Locations are the rooms, vehicles, or sites where your items live.
          </Text>

          <View className="gap-4">
            <View className="gap-2">
              <Controller
                control={control}
                name="unitType"
                render={({ field: { onChange, value } }) => (
                  <UnitTypePicker
                    value={value}
                    onChange={onChange}
                    unitTypes={unitTypesQuery.data?.results ?? []}
                    isPending={unitTypesQuery.isPending && !!orgId}
                    isError={unitTypesQuery.isError}
                    error={formState.errors.unitType?.message}
                    onCreateType={() => unitTypeSheetRef.current?.present()}
                  />
                )}
              />
              <Pressable
                accessibilityRole="button"
                hitSlop={4}
                onPress={() => unitTypeSheetRef.current?.present()}
                className="self-start active:opacity-70"
              >
                <Text variant="bodySmall" tone="muted">
                  Don&apos;t see the unit type you need?{" "}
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
                  label="Location name"
                  icon={<MapPin size={16} color={colors.textMuted} />}
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={formState.errors.name?.message}
                  placeholder="e.g. Garage, Van #2, Storage room"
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

          {createMutation.isError ? (
            <Text variant="bodySmall" tone="error">
              {getErrorMessage(createMutation.error)}
            </Text>
          ) : null}

          <Button
            label="Create location"
            onPress={onSubmit}
            loading={createMutation.isPending}
            disabled={!formState.isValid || !orgId}
          />
        </View>
      </ScrollView>

      <CreateUnitTypeSheet
        ref={unitTypeSheetRef}
        orgId={orgId}
        onCreated={handleUnitTypeCreated}
      />
    </View>
  );
}
