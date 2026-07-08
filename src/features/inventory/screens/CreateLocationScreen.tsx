import { useRouter } from "expo-router";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useToast } from "@/components/ui/Toast";
import { useActiveOrganization } from "@/features/organizations/hooks";
import { getErrorMessage } from "@/lib/api-error";

import { UnitForm } from "../components/UnitForm";
import { useCreateInventoryUnitMutation } from "../mutations";

/**
 * Create-location form: pick a unit type, name the location, optionally
 * describe it. On success it invalidates the units list (so the new location
 * appears on the Inventory screen), pops back, and toasts. The native header +
 * back button come from the Inventory tab's Stack navigator.
 */
export function CreateLocationScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();
  const { orgId } = useActiveOrganization();
  const createMutation = useCreateInventoryUnitMutation(orgId);

  return (
    <View className="flex-1 bg-background">
      <ScrollView
        className="flex-1"
        contentContainerClassName="flex-grow px-6 pb-8 pt-6"
        contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        <UnitForm
          orgId={orgId}
          level="top"
          introCopy="Locations are the rooms, vehicles, or sites where your items live."
          nameLabel="Location name"
          namePlaceholder="e.g. Garage, Van #2, Storage room"
          submitLabel="Create location"
          submitting={createMutation.isPending}
          errorMessage={
            createMutation.isError
              ? getErrorMessage(createMutation.error)
              : null
          }
          onSubmit={(values) =>
            createMutation.mutate(
              {
                name: values.name,
                unit_type: values.unitType,
                ...(values.description
                  ? { description: values.description }
                  : {}),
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
            )
          }
        />
      </ScrollView>
    </View>
  );
}
