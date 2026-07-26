import { FlashList } from "@shopify/flash-list";
import { Stack } from "expo-router";
import { useMemo } from "react";
import { ActivityIndicator, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text } from "@/components/ui/Text";
import { useActiveOrganization } from "@/features/organizations/hooks";
import { useThemeColors } from "@/hooks/useThemeColors";
import { getErrorMessage } from "@/lib/api-error";

import { AlertRow } from "../components/AlertRow";
import { AlertsListEmpty } from "../components/AlertsListEmpty";
import { useAlertsQuery } from "../queries";

/** Alerts tab screen: a paginated list of the org's active alerts, newest first. */
export function AlertsScreen() {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const { orgId } = useActiveOrganization();
  const alertsQuery = useAlertsQuery(orgId);

  // Flatten the loaded pages into one list for rendering.
  const alerts = useMemo(
    () => alertsQuery.data?.pages.flatMap((page) => page.results) ?? [],
    [alertsQuery.data],
  );
  const totalCount = alertsQuery.data?.pages[0]?.count ?? alerts.length;
  const hasAlerts = alerts.length > 0;

  const loadMore = () => {
    if (alertsQuery.hasNextPage && !alertsQuery.isFetchingNextPage) {
      alertsQuery.fetchNextPage();
    }
  };

  // Stable element (not an inline component) so it isn't remounted each render.
  const header = hasAlerts ? (
    <View className="pb-4">
      <Text variant="bodySmall" tone="muted">
        {totalCount} active {totalCount === 1 ? "alert" : "alerts"}
      </Text>
    </View>
  ) : null;

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen options={{ title: "Alerts" }} />
      {/* Bounded + centered so the list isn't a full-width column on web. */}
      <View className="w-full max-w-2xl flex-1 self-center">
        <FlashList
          data={alerts}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <AlertRow alert={item} />}
          ItemSeparatorComponent={() => <View className="h-3" />}
          ListHeaderComponent={header}
          ListEmptyComponent={
            <AlertsListEmpty
              isPending={alertsQuery.isPending && !!orgId}
              isError={alertsQuery.isError}
              errorMessage={getErrorMessage(alertsQuery.error)}
              onRetry={() => alertsQuery.refetch()}
            />
          }
          ListFooterComponent={
            alertsQuery.isFetchingNextPage ? (
              <View className="py-6">
                <ActivityIndicator color={colors.primary} />
              </View>
            ) : null
          }
          onEndReached={loadMore}
          onEndReachedThreshold={0.5}
          // This list is top-anchored (newest first) and paginates at the bottom,
          // so it doesn't need FlashList v2's default visible-position anchoring.
          maintainVisibleContentPosition={{ disabled: true }}
          contentContainerStyle={{
            paddingHorizontal: 16,
            paddingTop: 16,
            paddingBottom: insets.bottom + 24,
            flexGrow: 1,
          }}
          showsVerticalScrollIndicator={false}
        />
      </View>
    </View>
  );
}
