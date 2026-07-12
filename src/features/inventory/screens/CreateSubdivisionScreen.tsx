import { BottomSheetModalProvider } from "@gorhom/bottom-sheet";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { ScrollView, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import {
  FLOATING_CLOSE_CLEARANCE,
  FloatingCloseButton,
} from "@/components/ui/FloatingCloseButton";
import { ModalCloseButton } from "@/components/ui/ModalCloseButton";
import { ModalToastOutlet, useToast } from "@/components/ui/Toast";
import { useActiveOrganization } from "@/features/organizations/hooks";
import { getErrorMessage } from "@/lib/api-error";

import { UnitForm } from "../components/UnitForm";
import { useCreateInventoryUnitMutation } from "../mutations";

/** Create a sub-unit nested under `parent`, then pop back to that unit's detail. */
export function CreateSubdivisionScreen() {
  const router = useRouter();
  const toast = useToast();
  const { parent, parentName } = useLocalSearchParams<{
    parent: string;
    parentName?: string;
  }>();
  const { orgId } = useActiveOrganization();
  const createMutation = useCreateInventoryUnitMutation(orgId);

  const intro = parentName
    ? `A subdivision organizes where items live inside ${parentName}.`
    : "A subdivision organizes where items live inside this location.";

  // Presented as a native full-screen modal (see the tab1 layout), so give it its
  // own gesture root + sheet provider — otherwise UnitForm's unit-type picker
  // sheets would render behind the modal — and a header close button, since a
  // modal has no back button.
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <BottomSheetModalProvider>
        <View className="flex-1 bg-background">
          <Stack.Screen options={{ headerLeft: () => <ModalCloseButton /> }} />
          <ScrollView
            className="flex-1"
            contentContainerClassName="flex-grow px-6 pb-8 pt-6"
            contentContainerStyle={{ paddingBottom: FLOATING_CLOSE_CLEARANCE }}
            keyboardShouldPersistTaps="handled"
            automaticallyAdjustKeyboardInsets
          >
            <UnitForm
              orgId={orgId}
              level="sub"
              introCopy={intro}
              nameLabel="Subdivision name"
              namePlaceholder="e.g. Airway cabinet, Top shelf, Drawer 2"
              submitLabel="Create subdivision"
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
                    parent,
                    ...(values.description
                      ? { description: values.description }
                      : {}),
                  },
                  {
                    onSuccess: () => {
                      toast.show({
                        variant: "success",
                        message: "Created!",
                        size: "micro",
                      });
                      if (router.canGoBack()) router.back();
                      else router.replace("/");
                    },
                  },
                )
              }
            />
          </ScrollView>

          <FloatingCloseButton />

          <ModalToastOutlet />
        </View>
      </BottomSheetModalProvider>
    </GestureHandlerRootView>
  );
}
