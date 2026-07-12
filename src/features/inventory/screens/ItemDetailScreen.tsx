import { BottomSheetModalProvider } from "@gorhom/bottom-sheet";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { Minus, Plus, X } from "lucide-react-native";
import { useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { AtParIcon, BelowMinIcon } from "@/components/icons";
import { type BottomSheetRef } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import {
  FLOATING_CLOSE_CLEARANCE,
  FloatingCloseButton,
} from "@/components/ui/FloatingCloseButton";
import { Text } from "@/components/ui/Text";
import { ModalToastOutlet, useToast } from "@/components/ui/Toast";
import { useActiveOrganization } from "@/features/organizations/hooks";
import { useThemeColors } from "@/hooks/useThemeColors";
import { getErrorMessage } from "@/lib/api-error";

import { StockAdjustSheet } from "../components/StockAdjustSheet";
import {
  describeAdjustment,
  findOverviewItem,
  getOnHandStatus,
  type OnHandTone,
} from "../item-detail";
import { useCreateStockAdjustmentMutation } from "../mutations";
import { useItemAdjustmentsQuery, useUnitOverviewQuery } from "../queries";
import { formatMonthYear, formatQty } from "./location-detail-rows";

/**
 * Item Details — one item's stock within one location, opened as a modal from an
 * item row. Core fields come from the location's cached overview (found in its
 * item tree); Recent activity is fetched from the unit's adjustment ledger.
 */
export function ItemDetailScreen() {
  const { itemId, unitId } = useLocalSearchParams<{
    itemId: string;
    unitId: string;
  }>();
  const router = useRouter();
  const colors = useThemeColors();
  const { orgId } = useActiveOrganization();

  const overviewQuery = useUnitOverviewQuery(orgId, unitId);
  const activityQuery = useItemAdjustmentsQuery(orgId, unitId, itemId);

  const overview = overviewQuery.data;
  const item = overview ? findOverviewItem(overview.items, itemId) : null;

  // This screen is presented as a native modal (see the tab1 layout). A native
  // modal is its own view controller above the app root, so the root-level
  // BottomSheetModalProvider's portal — and its gesture root — don't reach into
  // it: a sheet presented from here would render *behind* the modal. Give the
  // modal its own gesture root + sheet provider so StockAdjustSheet surfaces on
  // top of this screen instead.
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <BottomSheetModalProvider>
        <View className="flex-1 bg-background">
          <Stack.Screen
            options={{
              title: overview?.name ?? "Item",
              headerLeft: () => (
                <Pressable
                  onPress={() => router.back()}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Close"
                  className="active:opacity-60"
                >
                  <X size={24} color={colors.textMain} />
                </Pressable>
              ),
            }}
          />

          {overviewQuery.isPending ? (
            <Centered>
              <ActivityIndicator />
            </Centered>
          ) : overviewQuery.isError ? (
            <Centered>
              <Text tone="muted" className="text-center">
                {getErrorMessage(overviewQuery.error)}
              </Text>
              <Button
                label="Try again"
                variant="secondary"
                onPress={() => overviewQuery.refetch()}
              />
            </Centered>
          ) : !item ? (
            <Centered>
              <Text tone="muted" className="text-center">
                This item isn&apos;t in this location anymore.
              </Text>
            </Centered>
          ) : (
            <ScrollView
              contentContainerStyle={{
                paddingBottom: FLOATING_CLOSE_CLEARANCE,
                paddingHorizontal: 16,
                paddingTop: 8,
              }}
              showsVerticalScrollIndicator={false}
            >
              {/* Header */}
              <View className="gap-1 pb-1">
                <Text variant="h2">{item.name}</Text>
                {item.description ? (
                  <Text variant="bodySmall" tone="muted">
                    {item.description}
                  </Text>
                ) : null}
              </View>

              <OnHandCard item={item} orgId={orgId} unitId={unitId} />

              {/* Details */}
              <View className="mt-4 overflow-hidden rounded-brand-card border border-border bg-card">
                <DetailRow
                  label="Par level (ideal)"
                  value={
                    item.par !== null
                      ? `${formatQty(item.par)}${item.unit_of_measure ? ` ${item.unit_of_measure.abbreviation}` : ""}`
                      : "—"
                  }
                />
                <DetailRow label="Location" value={overview?.name ?? "—"} />
                <DetailRow
                  label="Last counted"
                  value={
                    item.last_counted_at
                      ? formatMonthYear(item.last_counted_at)
                      : "Never"
                  }
                  last
                />
              </View>

              {/* Recent activity */}
              <Text variant="title" className="mb-2 mt-6">
                Recent activity
              </Text>
              {activityQuery.isPending ? (
                <View className="items-center py-6">
                  <ActivityIndicator />
                </View>
              ) : activityQuery.isError ? (
                <Text tone="muted">{getErrorMessage(activityQuery.error)}</Text>
              ) : activityQuery.data.results.length === 0 ? (
                <View className="rounded-brand-card border border-border bg-card px-4 py-6">
                  <Text tone="muted" className="text-center">
                    No activity yet
                  </Text>
                </View>
              ) : (
                <View className="overflow-hidden rounded-brand-card border border-border bg-card">
                  {activityQuery.data.results.map((adj, i) => (
                    <ActivityRow
                      key={adj.id}
                      adj={adj}
                      last={i === activityQuery.data.results.length - 1}
                    />
                  ))}
                </View>
              )}
            </ScrollView>
          )}

          {/* Reachable dismiss target at the bottom-center — the header X sits
              far in the top-left corner. Rendered outside the state branches so
              it's available while loading / on error too. */}
          <FloatingCloseButton />

          <ModalToastOutlet />
        </View>
      </BottomSheetModalProvider>
    </GestureHandlerRootView>
  );
}

/** Full-screen centered container for the loading / error / not-found states. */
function Centered({ children }: { children: ReactNode }) {
  return (
    <View className="flex-1 items-center justify-center gap-4 px-8">
      {children}
    </View>
  );
}

/** Maps an on-hand status tone to a raw theme color (for the bar + status icon). */
function useToneColor(tone: OnHandTone): string {
  const colors = useThemeColors();
  return {
    error: colors.error,
    warning: colors.warning,
    success: colors.success,
    muted: colors.textMuted,
  }[tone];
}

/** On-hand hero card: current stock, par target, a fill bar, status line, and the
 *  stock action buttons. Non-tracked items adjust in one tap; expiration-tracked
 *  items open the lot-picker sheet. */
function OnHandCard({
  item,
  orgId,
  unitId,
}: {
  item: NonNullable<ReturnType<typeof findOverviewItem>>;
  orgId: string | undefined;
  unitId: string | undefined;
}) {
  const colors = useThemeColors();
  const toast = useToast();
  const status = getOnHandStatus(item);
  const toneColor = useToneColor(status.tone);
  const uom = item.unit_of_measure?.abbreviation ?? "";

  const tracksExpiration = item.tracks_expiration;
  const outOfStock = Number(item.on_hand) <= 0;

  const sheetRef = useRef<BottomSheetRef>(null);
  const [sheetMode, setSheetMode] = useState<"add" | "use">("add");

  const adjust = useCreateStockAdjustmentMutation(orgId, unitId);
  const pendingType = adjust.isPending
    ? adjust.variables?.adjustment_type
    : undefined;

  const onAction = (mode: "add" | "use") => {
    if (tracksExpiration) {
      setSheetMode(mode);
      sheetRef.current?.present();
      return;
    }
    adjust.mutate(
      {
        item: item.id,
        adjustment_type: mode === "use" ? "remove" : "add",
        quantity: "1",
        ...(item.unit_of_measure
          ? { unit_of_measure: item.unit_of_measure.id }
          : {}),
      },
      {
        onError: (error) =>
          toast.show({
            variant: "error",
            title: mode === "use" ? "Couldn't use stock" : "Couldn't add stock",
            message: getErrorMessage(error),
          }),
      },
    );
  };

  return (
    <View className="mt-4 rounded-brand-card border border-border bg-card p-4">
      <View className="flex-row items-start justify-between">
        <Text variant="bodySmall" tone="muted">
          On hand
        </Text>
        {item.par !== null ? (
          <View className="rounded-full bg-surface-strong px-2.5 py-1">
            <Text variant="caption" tone="muted" className="font-semibold">
              Par {formatQty(item.par)}
            </Text>
          </View>
        ) : null}
      </View>

      <View className="mt-1 flex-row items-baseline gap-2">
        <Text variant="h1">{formatQty(item.on_hand)}</Text>
        {uom ? (
          <Text variant="bodyLarge" tone="muted">
            {uom}
          </Text>
        ) : null}
      </View>

      {status.progress !== null ? (
        <View className="mt-3 h-2 overflow-hidden rounded-full bg-surface-strong">
          <View
            className="h-full rounded-full"
            style={{
              width: `${Math.round(status.progress * 100)}%`,
              backgroundColor: toneColor,
            }}
          />
        </View>
      ) : null}

      <View className="mt-3 flex-row items-center gap-1.5">
        {status.tone === "success" ? (
          <AtParIcon size={16} color={toneColor} />
        ) : status.tone === "muted" ? null : (
          <BelowMinIcon size={16} color={toneColor} />
        )}
        <Text variant="bodySmall" tone={status.tone} className="font-semibold">
          {status.label}
        </Text>
      </View>

      {/* Stock actions */}
      <View className="mt-4 flex-row gap-3">
        <View className="flex-1">
          <Button
            label="Use 1"
            variant="tonal"
            loading={pendingType === "remove"}
            disabled={outOfStock || adjust.isPending}
            onPress={() => onAction("use")}
          />
        </View>
        <View className="flex-1">
          <Button
            label="Add 1"
            icon={<Plus size={18} color={colors.primaryForeground} />}
            loading={pendingType === "add"}
            disabled={adjust.isPending}
            onPress={() => onAction("add")}
          />
        </View>
      </View>

      {tracksExpiration ? (
        <StockAdjustSheet
          ref={sheetRef}
          mode={sheetMode}
          orgId={orgId}
          unitId={unitId}
          item={item}
          onCompleted={() => sheetRef.current?.dismiss()}
        />
      ) : null}
    </View>
  );
}

/** A label/value row inside the Details card; `last` drops its bottom divider. */
function DetailRow({
  label,
  value,
  last = false,
}: {
  label: string;
  value: string;
  last?: boolean;
}) {
  return (
    <View
      className={`flex-row items-center justify-between px-4 py-3.5 ${last ? "" : "border-b border-border"}`}
    >
      <Text variant="body" tone="muted">
        {label}
      </Text>
      <Text variant="body" className="font-semibold">
        {value}
      </Text>
    </View>
  );
}

/** One Recent-activity row: a +/− tile, a title, and a reason · date subtitle. */
function ActivityRow({
  adj,
  last,
}: {
  adj: Parameters<typeof describeAdjustment>[0];
  last: boolean;
}) {
  const colors = useThemeColors();
  const line = describeAdjustment(adj);
  const isAdd = line.direction === "add";

  return (
    <View
      className={`flex-row items-center gap-3 px-4 py-3 ${last ? "" : "border-b border-border"}`}
    >
      <View
        className={`h-9 w-9 items-center justify-center rounded-lg ${isAdd ? "bg-success-soft" : "bg-error-soft"}`}
      >
        {isAdd ? (
          <Plus size={18} color={colors.success} />
        ) : (
          <Minus size={18} color={colors.error} />
        )}
      </View>
      <View className="flex-1">
        <Text variant="body" className="font-semibold">
          {line.title}
        </Text>
        {line.subtitle ? (
          <Text variant="caption" tone="muted">
            {line.subtitle}
          </Text>
        ) : null}
      </View>
    </View>
  );
}
