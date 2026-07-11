import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { Minus, Plus, X } from "lucide-react-native";
import { type ReactNode } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AtParIcon, BelowMinIcon } from "@/components/icons";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useActiveOrganization } from "@/features/organizations/hooks";
import { useThemeColors } from "@/hooks/useThemeColors";
import { getErrorMessage } from "@/lib/api-error";

import {
  describeAdjustment,
  findOverviewItem,
  getOnHandStatus,
  type OnHandTone,
} from "../item-detail";
import { useItemAdjustmentsQuery, useUnitOverviewQuery } from "../queries";
import { formatMonthYear, formatQty } from "./location-detail-rows";

/** No-op stand-in for the stock actions — wired up in a later step. */
const noop = () => {};

/**
 * Item Details — one item's stock within one location, opened as a modal from an
 * item row. Core fields come from the location's cached overview (found in its
 * item tree); Recent activity is fetched from the unit's adjustment ledger.
 * Action buttons are rendered but inert for now.
 */
export function ItemDetailScreen() {
  const { itemId, unitId } = useLocalSearchParams<{
    itemId: string;
    unitId: string;
  }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const colors = useThemeColors();
  const { orgId } = useActiveOrganization();

  const overviewQuery = useUnitOverviewQuery(orgId, unitId);
  const activityQuery = useItemAdjustmentsQuery(orgId, unitId, itemId);

  const overview = overviewQuery.data;
  const item = overview ? findOverviewItem(overview.items, itemId) : null;

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen
        options={{
          title: overview?.name ?? "Item",
          headerRight: () => (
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
            paddingBottom: insets.bottom + 32,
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

          <OnHandCard item={item} />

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
    </View>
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
 *  (inert) stock action buttons. */
function OnHandCard({
  item,
}: {
  item: NonNullable<ReturnType<typeof findOverviewItem>>;
}) {
  const colors = useThemeColors();
  const status = getOnHandStatus(item);
  const toneColor = useToneColor(status.tone);
  const uom = item.unit_of_measure?.abbreviation ?? "";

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

      {/* Stock actions — rendered but not wired up yet. */}
      <View className="mt-4 gap-3">
        <View className="flex-row gap-3">
          <View className="flex-1">
            <Button label="Use 1" variant="tonal" onPress={noop} />
          </View>
          <View className="flex-1">
            <Button
              label="Add 1"
              icon={<Plus size={18} color={colors.primaryForeground} />}
              onPress={noop}
            />
          </View>
        </View>
        <View className="flex-row gap-3">
          <View className="flex-1">
            <Button label="Use 2" variant="tonal" onPress={noop} />
          </View>
          <View className="flex-1">
            <Button label="Restock +50" variant="tonal" onPress={noop} />
          </View>
        </View>
      </View>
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
