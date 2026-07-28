import { Stack, useLocalSearchParams } from "expo-router";
import { ActivityIndicator, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  AtParIcon,
  BelowMinIcon,
  BelowParIcon,
  ExpiringIcon,
  type AppIcon,
} from "@/components/icons";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Text } from "@/components/ui/Text";
import { useActiveOrganization } from "@/features/organizations/hooks";
import { useThemeColors } from "@/hooks/useThemeColors";
import { getErrorMessage } from "@/lib/api-error";

import {
  ALERT_STATUS_LABEL,
  ALERT_TYPE_LABEL,
  alertKind,
  alertPresentation,
  formatDateTime,
  formatLongDate,
  formatQty,
  uomSuffix,
  type AlertKind,
} from "../alert-display";
import { useAlertQuery } from "../queries";
import type { Alert } from "../types";

/** The tone-tinted glyph for each alert kind (mirrors the list row). */
const kindIcons: Record<AlertKind, AppIcon> = {
  "out-of-stock": BelowMinIcon,
  "below-min": BelowMinIcon,
  "below-par": BelowParIcon,
  expiring: ExpiringIcon,
};

/**
 * Alert detail: the full read-only view of one system-raised alert, reached from
 * a list row. Fetches the single alert by id and lays out its condition (a
 * tone-tinted hero with an on-hand/par bar for low-quantity) plus every raw
 * field. Alerts can't be mutated, so there are no actions — just the record.
 */
export function AlertDetailScreen() {
  const { alertId } = useLocalSearchParams<{ alertId: string }>();
  const insets = useSafeAreaInsets();
  const { orgId } = useActiveOrganization();
  const alertQuery = useAlertQuery(orgId, alertId);
  const alert = alertQuery.data;

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen options={{ title: "Alert" }} />

      {alertQuery.isPending ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator />
        </View>
      ) : alertQuery.isError ? (
        <View className="flex-1 items-center justify-center gap-4 px-8">
          <Text tone="muted" className="text-center">
            {getErrorMessage(alertQuery.error)}
          </Text>
          <Button
            label="Try again"
            variant="secondary"
            onPress={() => alertQuery.refetch()}
          />
        </View>
      ) : !alert ? (
        // Defensive: settled without pending/error but no data. Narrows `alert`.
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: 16,
            paddingTop: 8,
            paddingBottom: insets.bottom + 24,
          }}
          showsVerticalScrollIndicator={false}
        >
          {/* Bounded + centered so it isn't a full-width column on web. */}
          <View className="w-full max-w-2xl self-center">
            <AlertHeader alert={alert} />
            <ConditionCard alert={alert} />
            <DetailsCard alert={alert} />
          </View>
        </ScrollView>
      )}
    </View>
  );
}

/** Item name, location trail, and the kind + lifecycle badges. */
function AlertHeader({ alert }: { alert: Alert }) {
  const { tone, badgeLabel } = alertPresentation(alert);
  const Icon = kindIcons[alertKind(alert)];
  const resolved = alert.status === "resolved";

  return (
    <View className="gap-3 pb-4 pt-2">
      <View className="gap-1">
        <Text variant="h2">{alert.item_name}</Text>
        <Text variant="bodySmall" tone="muted">
          {alert.unit_path || alert.unit_name}
        </Text>
      </View>
      <View className="flex-row flex-wrap items-center gap-2">
        <StatusBadge tone={tone} icon={Icon} label={badgeLabel} />
        <StatusBadge
          tone={resolved ? "success" : "muted"}
          icon={resolved ? AtParIcon : ExpiringIcon}
          label={ALERT_STATUS_LABEL[alert.status]}
        />
      </View>
    </View>
  );
}

/**
 * The at-a-glance condition. Low-quantity alerts get an on-hand vs. par hero with
 * a tone-tinted fill bar; expiring alerts get the expiry line. All values are the
 * snapshot the system captured when it raised the alert.
 */
function ConditionCard({ alert }: { alert: Alert }) {
  const colors = useThemeColors();
  const { tone } = alertPresentation(alert);
  const toneColor = tone === "danger" ? colors.error : colors.warning;
  const textTone = tone === "danger" ? "error" : "warning";
  const suffix = uomSuffix(alert);
  const unit = suffix ? ` ${suffix}` : "";

  if (alert.alert_type === "low_quantity") {
    const onHand = Number(alert.on_hand_quantity);
    const threshold =
      alert.threshold_quantity != null
        ? Number(alert.threshold_quantity)
        : null;
    const progress =
      threshold && threshold > 0
        ? Math.min(1, Math.max(0, onHand / threshold))
        : null;

    return (
      <View className="rounded-brand-card border border-border bg-card p-4">
        <Text variant="bodySmall" tone="muted">
          On hand
        </Text>
        <View className="mt-1 flex-row items-baseline gap-2">
          <Text variant="h1" tone={textTone}>
            {formatQty(alert.on_hand_quantity)}
          </Text>
          {suffix ? (
            <Text variant="bodyLarge" tone="muted">
              {suffix}
            </Text>
          ) : null}
        </View>

        {progress !== null ? (
          <View className="mt-3 h-2 overflow-hidden rounded-full bg-surface-strong">
            <View
              className="h-full rounded-full"
              style={{
                width: `${Math.round(progress * 100)}%`,
                backgroundColor: toneColor,
              }}
            />
          </View>
        ) : null}

        {/* Min and Par as prominent, labeled tiles — the key reference values, so
            they read at a glance rather than as small pills. A null min is
            omitted here; the details list below spells it out as "Not set". */}
        {alert.min_quantity != null || threshold != null ? (
          <View className="mt-4 flex-row gap-3">
            {alert.min_quantity != null ? (
              <ThresholdTile
                label="Min"
                value={`${formatQty(alert.min_quantity)}${unit}`}
              />
            ) : null}
            {threshold != null ? (
              <ThresholdTile
                label="Par"
                value={`${formatQty(alert.threshold_quantity as string)}${unit}`}
              />
            ) : null}
          </View>
        ) : null}
      </View>
    );
  }

  // Expiring soon.
  return (
    <View className="rounded-brand-card border border-border bg-card p-4">
      <Text variant="bodySmall" tone="muted">
        Expires
      </Text>
      <Text variant="h3" tone={textTone} className="mt-1">
        {alert.expiration_date ? formatLongDate(alert.expiration_date) : "Soon"}
      </Text>
      {alert.lot_number ? (
        <Text variant="bodySmall" tone="muted" className="mt-1">
          Lot {alert.lot_number}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * A labeled tile for a threshold (Min / Par) in the condition hero. Larger and
 * higher-contrast than a pill so these key reference numbers stand out and read
 * at a glance. Renders side-by-side in an equal-width row.
 */
function ThresholdTile({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-1 rounded-brand-input bg-surface-strong px-3 py-2.5">
      <Text variant="overline" tone="muted">
        {label}
      </Text>
      <Text variant="h4" className="mt-0.5">
        {value}
      </Text>
    </View>
  );
}

/** Every raw field, as a label/value list. Rows absent for a given alert are dropped. */
function DetailsCard({ alert }: { alert: Alert }) {
  const suffix = uomSuffix(alert);
  const unit = suffix ? ` ${suffix}` : "";

  const uomLabel =
    alert.unit_of_measure_name != null
      ? suffix
        ? `${alert.unit_of_measure_name} (${suffix})`
        : alert.unit_of_measure_name
      : null;

  // Built conditionally so kind-specific and empty fields simply don't appear.
  // `muted` renders a placeholder value (e.g. an unset min) in the muted tone.
  const rows: { label: string; value: string; muted?: boolean }[] = [
    { label: "Location", value: alert.unit_path || alert.unit_name },
    { label: "Alert type", value: ALERT_TYPE_LABEL[alert.alert_type] },
    { label: "Status", value: ALERT_STATUS_LABEL[alert.status] },
    ...(uomLabel ? [{ label: "Unit of measure", value: uomLabel }] : []),
    {
      label: "On hand",
      value: `${formatQty(alert.on_hand_quantity)}${unit}`,
    },
    // Min applies only to low-quantity alerts. When the par line has no min (or
    // it predates the snapshot backfill) it's null — show "Not set", not 0.
    ...(alert.alert_type === "low_quantity"
      ? [
          alert.min_quantity != null
            ? { label: "Min", value: `${formatQty(alert.min_quantity)}${unit}` }
            : { label: "Min", value: "Not set", muted: true },
        ]
      : []),
    ...(alert.threshold_quantity != null
      ? [
          {
            label: "Par level",
            value: `${formatQty(alert.threshold_quantity)}${unit}`,
          },
        ]
      : []),
    ...(alert.expiration_date
      ? [{ label: "Expiration", value: formatLongDate(alert.expiration_date) }]
      : []),
    ...(alert.lot_number
      ? [{ label: "Lot number", value: alert.lot_number }]
      : []),
    { label: "Raised", value: formatDateTime(alert.created_at) },
    ...(alert.resolved_at
      ? [{ label: "Resolved", value: formatDateTime(alert.resolved_at) }]
      : []),
  ];

  return (
    <View className="mt-4 overflow-hidden rounded-brand-card border border-border bg-card">
      {rows.map((row, i) => (
        <DetailRow
          key={row.label}
          label={row.label}
          value={row.value}
          muted={row.muted}
          last={i === rows.length - 1}
        />
      ))}
    </View>
  );
}

/**
 * A label/value row inside the Details card; `last` drops its bottom divider.
 * `muted` renders the value as a muted placeholder (e.g. "Not set") instead of
 * the emphasized default.
 */
function DetailRow({
  label,
  value,
  muted = false,
  last = false,
}: {
  label: string;
  value: string;
  muted?: boolean;
  last?: boolean;
}) {
  return (
    <View
      className={`flex-row items-center justify-between gap-4 px-4 py-3.5 ${last ? "" : "border-b border-border"}`}
    >
      <Text variant="body" tone="muted">
        {label}
      </Text>
      <Text
        variant="body"
        tone={muted ? "muted" : "default"}
        className={`flex-1 text-right ${muted ? "" : "font-semibold"}`}
      >
        {value}
      </Text>
    </View>
  );
}
