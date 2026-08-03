import { Stack, useRouter } from "expo-router";
import { ActivityIndicator, ScrollView, View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useUnitTypesQuery } from "@/features/inventory/queries";
import { getErrorMessage } from "@/lib/api-error";

import { AlertsSummaryCard } from "../components/AlertsSummaryCard";
import { CurrentPlanCard } from "../components/CurrentPlanCard";
import { MyMembershipCard } from "../components/MyMembershipCard";
import { PlanUsageSection } from "../components/PlanUsageSection";
import { UnitTypesUsageSection } from "../components/UnitTypesUsageSection";
import { useActiveOrganization } from "../hooks";
import { useOrgAlertSummaryQuery, useSubscriptionQuery } from "../queries";

/** The Organization tab dashboard: alerts, current plan, and plan usage. */
export function OrganizationScreen() {
  const router = useRouter();
  const {
    organization,
    orgId,
    isPending: orgPending,
    isError: orgError,
    error: orgErrorObj,
    refetch: refetchOrg,
  } = useActiveOrganization();
  const subscriptionQuery = useSubscriptionQuery(orgId);
  const alertsQuery = useOrgAlertSummaryQuery(orgId);
  // Per-level unit-type counts for the Unit types section. The subscription
  // tracks only the combined pool, so each level's own count comes from its
  // list query (cheap, and shared with the managers' caches).
  const locationTypesQuery = useUnitTypesQuery(orgId, "top");
  const subUnitTypesQuery = useUnitTypesQuery(orgId, "sub");

  // Native header title = org name (falls back while loading). Set here so it
  // overrides the layout's static "Organization" title once the org resolves.
  const title = organization?.name ?? "Organization";

  // Screen-level gate on the org + subscription (the always-present content).
  // The alerts card owns its own loading/error inline, so a missing alerts
  // endpoint never blocks the rest of the screen.
  if (orgPending || (!!orgId && subscriptionQuery.isPending)) {
    return (
      <>
        <Stack.Screen options={{ title }} />
        <View className="flex-1 items-center justify-center bg-background">
          <ActivityIndicator />
        </View>
      </>
    );
  }

  if (orgError || subscriptionQuery.isError || !subscriptionQuery.data) {
    const message = orgId
      ? getErrorMessage(subscriptionQuery.error)
      : getErrorMessage(orgErrorObj);
    return (
      <>
        <Stack.Screen options={{ title }} />
        <View className="flex-1 items-center justify-center gap-3 bg-background px-6">
          <Text tone="muted" className="text-center">
            {message}
          </Text>
          <Button
            variant="secondary"
            label="Try again"
            onPress={() => {
              if (!orgId) {
                refetchOrg();
              } else {
                subscriptionQuery.refetch();
                alertsQuery.refetch();
              }
            }}
          />
        </View>
      </>
    );
  }

  const subscription = subscriptionQuery.data;

  return (
    <>
      <Stack.Screen options={{ title }} />
      <ScrollView
        className="flex-1 bg-background"
        contentContainerClassName="grow px-6 py-4"
      >
        <View className="w-full max-w-2xl gap-6 self-center">
          <AlertsSummaryCard
            summary={alertsQuery.data}
            isPending={alertsQuery.isPending}
            isError={alertsQuery.isError}
            onPress={() => router.push("/alerts")}
          />
          <MyMembershipCard onPress={() => router.push("/my-titles")} />
          <CurrentPlanCard
            planName={subscription.plan.name}
            onPress={() => router.push("/manage-plan")}
          />
          <PlanUsageSection
            subscription={subscription}
            onManageMembers={() => router.push("/members")}
            onManageTitles={() => router.push("/titles")}
            onManageLocations={() => router.push("/location-manager")}
            onManageItems={() => router.push("/item-catalog")}
            onManageUnitsOfMeasure={() => router.push("/units-of-measure")}
          />
          <UnitTypesUsageSection
            subscription={subscription}
            locationTypeCount={locationTypesQuery.data?.count}
            subUnitTypeCount={subUnitTypesQuery.data?.count}
            onManageLocationTypes={() => router.push("/location-types")}
            onManageUnitTypes={() => router.push("/unit-types")}
          />
        </View>
      </ScrollView>
    </>
  );
}
