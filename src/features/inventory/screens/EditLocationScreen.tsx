import { BottomSheetModalProvider } from "@gorhom/bottom-sheet";
import { zodResolver } from "@hookform/resolvers/zod";
import { Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { ActivityIndicator, ScrollView, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { Button } from "@/components/ui/Button";
import {
  FLOATING_CLOSE_CLEARANCE,
  FloatingCloseButton,
} from "@/components/ui/FloatingCloseButton";
import { Text } from "@/components/ui/Text";
import { ModalToastOutlet, useToast } from "@/components/ui/Toast";
import { useActiveOrganization } from "@/features/organizations/hooks";
import { useModalDismiss } from "@/hooks/useModalDismiss";
import { getErrorMessage, getFieldErrors } from "@/lib/api-error";

import { UnitFormFields } from "../components/UnitFormFields";
import { useUpdateInventoryUnitMutation } from "../mutations";
import { useUnitOverviewQuery } from "../queries";
import { unitFormSchema, type UnitFormInput } from "../schemas";
import { buildUpdateUnitPayload } from "../unit-payload";

/** Maps API serializer field names to this form's field names for 400 mapping. */
const FIELD_MAP: Record<string, keyof UnitFormInput> = {
  name: "name",
  unit_type: "unitType",
  description: "description",
};

/**
 * Full-screen modal editor for one inventory unit's type, name, and description
 * — a location or, when `level` is "sub", a subdivision. Seeds instantly from
 * the unit overview the detail screen already cached and saves via PATCH.
 *
 * The save control is the floating pill rather than a header button: it reads
 * "Close" until the form is dirty and "Save" after, so the same reachable target
 * both discards nothing and commits changes. The header X always discards.
 */
export function EditLocationScreen() {
  const params = useLocalSearchParams<{ id: string; level?: string }>();
  const id = params.id;
  // Params arrive as strings; anything but an explicit "sub" is a top-level unit.
  const isSubUnit = params.level === "sub";
  const level = isSubUnit ? "sub" : "top";

  const toast = useToast();
  const dismiss = useModalDismiss();
  const { orgId } = useActiveOrganization();
  const overviewQuery = useUnitOverviewQuery(orgId, id);
  const updateMutation = useUpdateInventoryUnitMutation(orgId);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const { control, handleSubmit, reset, setError, setValue, formState } =
    useForm<UnitFormInput>({
      resolver: zodResolver(unitFormSchema),
      defaultValues: { unitType: "", name: "", description: "" },
      mode: "onChange",
    });

  const overview = overviewQuery.data;

  // Seed the form the first time the unit resolves — usually immediately, from
  // the detail screen's cache. Guarded by a ref rather than keyed on `overview`
  // alone: a background refetch produces a new object identity, and resetting on
  // that would silently wipe edits in progress. The reset also fixes the
  // baseline that `formState.isDirty` (and so the pill's label) compares to.
  const seeded = useRef(false);
  useEffect(() => {
    if (overview && !seeded.current) {
      seeded.current = true;
      reset({
        unitType: overview.unit_type?.id ?? "",
        name: overview.name,
        description: overview.description,
      });
    }
  }, [overview, reset]);

  const save = handleSubmit((values) => {
    setSubmitError(null);
    updateMutation.mutate(
      {
        unitId: id,
        parent: overview?.parent ?? null,
        payload: buildUpdateUnitPayload(values),
      },
      {
        onSuccess: () => {
          toast.show({
            variant: "success",
            message: "Saved!",
            size: "micro",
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
  });

  // Changing a value back to what it was returns the pill to "Close" — isDirty
  // compares against the seeded baseline rather than latching on first edit.
  const { isDirty } = formState;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <BottomSheetModalProvider>
        <View className="flex-1 bg-background">
          <Stack.Screen
            options={{ title: isSubUnit ? "Edit sub-unit" : "Edit location" }}
          />

          {/*
            Check for data first, not `isPending`/`isError`. In TanStack Query
            v5 a failed *background* refetch (e.g. `refetchOnMount` after this
            screen's 30s staleTime elapses) sets `isError: true` unconditionally,
            even though `data` is still populated from the prior successful
            fetch — that's why v5 exposes `isRefetchError` separately. If we
            checked `isError` before `overview`, a stale-but-cached, seeded form
            would vanish behind the error UI (worse mid-edit: the pill would
            still read "Save" over a blank body). Checking `overview` first lets
            the seeded form survive a failed background refetch; the spinner is
            the fallback (not `isPending`) so an idle query (`enabled: false`,
            no `orgId` yet) doesn't fall through to the error branch.
          */}
          {overview ? (
            <ScrollView
              className="flex-1"
              contentContainerClassName="flex-grow px-6 pt-6"
              contentContainerStyle={{ paddingBottom: FLOATING_CLOSE_CLEARANCE }}
              keyboardShouldPersistTaps="handled"
              automaticallyAdjustKeyboardInsets
            >
              <View className="w-full max-w-md gap-6 self-center">
                <UnitFormFields
                  orgId={orgId}
                  level={level}
                  control={control}
                  errors={formState.errors}
                  setValue={setValue}
                  nameLabel={isSubUnit ? "Subdivision name" : "Location name"}
                  namePlaceholder={
                    isSubUnit
                      ? "e.g. Airway cabinet, Top shelf, Drawer 2"
                      : "e.g. Garage, Van #2, Storage room"
                  }
                />

                {submitError ? (
                  <Text variant="bodySmall" tone="error">
                    {submitError}
                  </Text>
                ) : null}
              </View>
            </ScrollView>
          ) : overviewQuery.isError ? (
            <View className="flex-1 items-center justify-center gap-4 px-8">
              <Text tone="muted" className="text-center">
                {getErrorMessage(overviewQuery.error)}
              </Text>
              <Button
                label="Try again"
                variant="secondary"
                onPress={() => overviewQuery.refetch()}
              />
            </View>
          ) : (
            <View className="flex-1 items-center justify-center">
              <ActivityIndicator />
            </View>
          )}

          <FloatingCloseButton
            label={isDirty ? "Save" : "Close"}
            loading={updateMutation.isPending}
            onPress={isDirty ? save : dismiss}
          />

          <ModalToastOutlet />
        </View>
      </BottomSheetModalProvider>
    </GestureHandlerRootView>
  );
}
