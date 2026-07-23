import { zodResolver } from "@hookform/resolvers/zod";
import { Stack, useLocalSearchParams } from "expo-router";
import { Hash, Package } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { SelectableOption } from "@/components/ui/SelectableOption";
import { Switch } from "@/components/ui/Switch";
import { Text } from "@/components/ui/Text";
import { TextInput } from "@/components/ui/TextInput";
import { ModalToastOutlet, useToast } from "@/components/ui/Toast";
import { useActiveOrganization } from "@/features/organizations/hooks";
import { useModalDismiss } from "@/hooks/useModalDismiss";
import { useThemeColors } from "@/hooks/useThemeColors";
import { getErrorMessage, getFieldErrors } from "@/lib/api-error";

import { buildUpdateItemPayload } from "../item-payload";
import { useDeleteItemMutation, useUpdateItemMutation } from "../mutations";
import { useItemQuery, useUnitsOfMeasureQuery } from "../queries";
import { editItemSchema, type EditItemInput } from "../schemas";

/** Maps API serializer field names to this form's field names for 400 mapping. */
const FIELD_MAP: Record<string, keyof EditItemInput> = {
  name: "name",
  sku: "sku",
  description: "description",
  default_unit_of_measure: "defaultUom",
  tracks_expiration: "tracksExpiration",
  expiration_warning_days: "expirationWarningDays",
};

/**
 * Full-screen modal editor for one catalog item. Seeds instantly from the list
 * cache (via useItemQuery's initialData), saves via PATCH, and hosts delete with
 * an inline two-step confirm. Close (X) and the header live in the tab2 layout;
 * this screen owns the Save action and the form body.
 */
export function EditItemScreen() {
  const { itemId } = useLocalSearchParams<{ itemId: string }>();
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const dismiss = useModalDismiss();
  const { orgId, organization } = useActiveOrganization();

  const itemQuery = useItemQuery(orgId, itemId);
  const uomsQuery = useUnitsOfMeasureQuery(orgId);
  const updateMutation = useUpdateItemMutation(orgId);
  const deleteMutation = useDeleteItemMutation(orgId);

  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const { control, handleSubmit, reset, setError, watch, formState } =
    useForm<EditItemInput>({
      resolver: zodResolver(editItemSchema),
      defaultValues: {
        name: "",
        sku: "",
        description: "",
        defaultUom: "",
        tracksExpiration: false,
        expirationWarningDays: "",
      },
      mode: "onChange",
    });

  const item = itemQuery.data;

  // Populate the form once the item is available (usually immediately, seeded
  // from the list cache).
  useEffect(() => {
    if (item) {
      reset({
        name: item.name,
        sku: item.sku,
        description: item.description,
        defaultUom: item.default_unit_of_measure ?? "",
        tracksExpiration: item.tracks_expiration,
        expirationWarningDays:
          item.expiration_warning_days === null
            ? ""
            : String(item.expiration_warning_days),
      });
    }
  }, [item, reset]);

  const tracksExpiration = watch("tracksExpiration");
  const uoms = uomsQuery.data?.results ?? [];
  // The org-wide fallback used when this item leaves its warning lead time blank.
  // Surfaced under the field so "leave blank" is an informed choice.
  const orgDefaultWarningDays = organization?.default_expiration_warning_days;

  const submit = (values: EditItemInput) => {
    setSubmitError(null);
    updateMutation.mutate(
      { itemId: itemId as string, payload: buildUpdateItemPayload(values) },
      {
        onSuccess: () => {
          toast.show({
            variant: "success",
            title: "Saved",
            message: "Item updated",
          });
          dismiss();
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
  };

  const onSave = handleSubmit(submit);

  const confirmDelete = () => {
    setDeleteError(null);
    deleteMutation.mutate(itemId as string, {
      onSuccess: () => {
        toast.show({
          variant: "success",
          title: "Deleted",
          message: "Item deleted",
        });
        dismiss();
      },
      // A 409 (item still referenced) surfaces its detail here; keep the screen
      // open so the user can go remove the references first.
      onError: (error) => setDeleteError(getErrorMessage(error)),
    });
  };

  const saveDisabled = updateMutation.isPending || !formState.isValid;

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Save item"
              hitSlop={8}
              disabled={saveDisabled}
              onPress={onSave}
              className="px-3 py-1 active:opacity-60"
            >
              <Text
                variant="body"
                className="font-semibold"
                style={{
                  color: saveDisabled ? colors.textMuted : colors.primary,
                }}
              >
                Save
              </Text>
            </Pressable>
          ),
        }}
      />

      {itemQuery.isPending ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : itemQuery.isError ? (
        <View className="flex-1 items-center justify-center gap-3 px-6">
          <Text tone="muted" className="text-center">
            {getErrorMessage(itemQuery.error)}
          </Text>
          <Button
            label="Try again"
            variant="secondary"
            onPress={() => itemQuery.refetch()}
          />
        </View>
      ) : (
        <ScrollView
          className="flex-1"
          contentContainerClassName="px-6 pt-6"
          contentContainerStyle={{ paddingBottom: insets.bottom }}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          showsVerticalScrollIndicator={false}
        >
          <View className="gap-4">
            <Controller
              control={control}
              name="name"
              render={({ field: { onChange, onBlur, value } }) => (
                <TextInput
                  label="Item name"
                  icon={<Package size={18} color={colors.textMuted} />}
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={formState.errors.name?.message}
                  placeholder="e.g. Gauze 4x4"
                  autoCapitalize="words"
                />
              )}
            />

            <Controller
              control={control}
              name="sku"
              render={({ field: { onChange, onBlur, value } }) => (
                <TextInput
                  label="SKU (optional)"
                  icon={<Hash size={18} color={colors.textMuted} />}
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={formState.errors.sku?.message}
                  placeholder="e.g. GZ-44"
                  autoCapitalize="characters"
                  autoCorrect={false}
                />
              )}
            />

            <Controller
              control={control}
              name="description"
              render={({ field: { onChange, onBlur, value } }) => (
                <TextInput
                  label="Description (optional)"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={formState.errors.description?.message}
                  placeholder="Notes about this item"
                  multiline
                />
              )}
            />

            {/* Default unit — existing org units; tap the selected one to clear. */}
            <Controller
              control={control}
              name="defaultUom"
              render={({ field: { onChange, value } }) => (
                <View className="gap-2">
                  <Text variant="label" tone="muted">
                    Default unit (optional)
                  </Text>
                  {uoms.length === 0 ? (
                    <Text variant="bodySmall" tone="muted">
                      No units of measure yet.
                    </Text>
                  ) : (
                    <View className="gap-2">
                      {uoms.map((uom) => (
                        <SelectableOption
                          key={uom.id}
                          selected={uom.id === value}
                          onPress={() =>
                            onChange(uom.id === value ? "" : uom.id)
                          }
                          title={uom.name}
                          description={uom.abbreviation || undefined}
                        />
                      ))}
                    </View>
                  )}
                </View>
              )}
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
                      We&apos;ll ask for an expiration date each time you add
                      this item.
                    </Text>
                  </View>
                  <Switch value={value} onValueChange={onChange} />
                </View>
              )}
            />

            {/* Warning lead time — only meaningful when expiration is tracked. */}
            {tracksExpiration ? (
              <Controller
                control={control}
                name="expirationWarningDays"
                render={({ field: { onChange, onBlur, value } }) => (
                  <View className="gap-1.5">
                    <TextInput
                      label="Expiration warning (days before)"
                      value={value}
                      onChangeText={onChange}
                      onBlur={onBlur}
                      error={formState.errors.expirationWarningDays?.message}
                      placeholder="Leave blank to use the org default"
                      keyboardType="number-pad"
                    />
                    {orgDefaultWarningDays !== undefined ? (
                      <Text variant="caption" tone="muted">
                        Org default: {orgDefaultWarningDays}{" "}
                        {orgDefaultWarningDays === 1 ? "day" : "days"}
                      </Text>
                    ) : null}
                  </View>
                )}
              />
            ) : null}

            {submitError ? (
              <Text variant="bodySmall" tone="error">
                {submitError}
              </Text>
            ) : null}

            <Button
              label="Save changes"
              onPress={onSave}
              loading={updateMutation.isPending}
              disabled={saveDisabled}
            />

            {/* Delete — inline two-step confirm (no Alert.alert; web-safe). */}
            <View className="mt-6 gap-2 border-t border-border pt-6">
              {deleteError ? (
                <Text variant="bodySmall" tone="error">
                  {deleteError}
                </Text>
              ) : null}
              {confirmingDelete ? (
                <View className="gap-3">
                  <Text variant="bodySmall" tone="muted">
                    Delete this item? This can&apos;t be undone.
                  </Text>
                  <View className="flex-row gap-3">
                    <View className="flex-1">
                      <Button
                        label="Cancel"
                        variant="secondary"
                        onPress={() => setConfirmingDelete(false)}
                        disabled={deleteMutation.isPending}
                      />
                    </View>
                    <View className="flex-1">
                      <Button
                        label="Delete"
                        variant="danger"
                        onPress={confirmDelete}
                        loading={deleteMutation.isPending}
                      />
                    </View>
                  </View>
                </View>
              ) : (
                <Button
                  label="Delete item"
                  variant="danger"
                  onPress={() => {
                    setDeleteError(null);
                    setConfirmingDelete(true);
                  }}
                />
              )}
            </View>
          </View>
        </ScrollView>
      )}

      {/* Presented as a native full-screen modal (see the tab2 layout). This
          outlet makes save/delete toasts surface ABOVE the modal instead of
          behind it — every toast-using fullScreenModal in this repo renders one
          (e.g. ItemDetailScreen, CreateParTemplateScreen). Placed at the root so
          it covers the loading / error / form branches alike. */}
      <ModalToastOutlet />
    </View>
  );
}
