import { Check, Plus } from "lucide-react-native";
import { useEffect, useMemo, useState, type Ref } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";

import { BottomSheet, type BottomSheetRef } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { TextInput } from "@/components/ui/TextInput";
import { useThemeColors } from "@/hooks/useThemeColors";
import { getErrorMessage } from "@/lib/api-error";

import {
  buildLotAdjustmentPayload,
  lotAdjustmentError,
  sortLotsByExpiration,
} from "../adjustment-payload";
import { useCreateStockAdjustmentMutation } from "../mutations";
import { useItemStockLotsQuery } from "../queries";
import type { OverviewItem, StockLot } from "../types";
import { ExpirationDateField } from "./ExpirationDateField";
import { formatMonthYear, formatQty } from "../screens/location-detail-rows";

export interface StockAdjustSheetProps {
  ref?: Ref<BottomSheetRef>;
  mode: "add" | "use";
  orgId: string | undefined;
  unitId: string | undefined;
  item: OverviewItem;
  /** Called after a successful adjustment so the parent can dismiss the sheet. */
  onCompleted?: () => void;
}

/**
 * Lot-targeted stock adjustment sheet for expiration-tracked items. In `use`
 * mode the user picks a lot to draw from (earliest-expiring preselected). In
 * `add` mode they top up an existing lot or create a new one with an expiration
 * date. Non-tracked items never open this — they adjust their single lot in one
 * tap from the card.
 */
export function StockAdjustSheet({
  ref,
  mode,
  orgId,
  unitId,
  item,
  onCompleted,
}: StockAdjustSheetProps) {
  const colors = useThemeColors();
  const lotsQuery = useItemStockLotsQuery(orgId, unitId, item.id, true);
  const adjust = useCreateStockAdjustmentMutation(orgId, unitId);

  const lots = useMemo(
    () => sortLotsByExpiration(lotsQuery.data?.results ?? []),
    [lotsQuery.data],
  );

  const [quantity, setQuantity] = useState("1");
  const [selectedLotId, setSelectedLotId] = useState<string | null>(null);
  const [isNewLot, setIsNewLot] = useState(false);
  const [newExpirationDate, setNewExpirationDate] = useState<Date | null>(null);

  // Preselect the earliest-expiring lot (FEFO) once lots load / mode changes.
  // Add mode starts unselected so neither an existing lot nor "New lot" is
  // presumed; use mode preselects the first lot.
  useEffect(() => {
    // Intentional form reset synced to the `mode`/`lots` external inputs
    // (not derived render state), so a direct setState here is correct.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setQuantity("1");
    setIsNewLot(false);
    setNewExpirationDate(null);
    setSelectedLotId(mode === "use" ? (lots[0]?.id ?? null) : null);
    adjust.reset();
    // Re-run when the sheet's mode changes or the lot set loads.
  }, [mode, lots]); // eslint-disable-line react-hooks/exhaustive-deps

  const selectedLot = lots.find((l) => l.id === selectedLotId) ?? null;
  const validationError = lotAdjustmentError({
    mode,
    quantity,
    lot: isNewLot ? null : selectedLot,
    isNewLot,
    newExpirationDate,
  });

  const title = mode === "use" ? `Use ${item.name}` : `Add ${item.name}`;
  const confirmLabel = mode === "use" ? "Use stock" : "Add stock";

  const onConfirm = () => {
    const payload = buildLotAdjustmentPayload({
      mode,
      item: item.id,
      quantity,
      lot: isNewLot ? null : selectedLot,
      newExpirationDate,
      itemUnitOfMeasure: item.unit_of_measure?.id ?? null,
    });
    adjust.mutate(payload, { onSuccess: () => onCompleted?.() });
  };

  const selectLot = (lot: StockLot) => {
    setIsNewLot(false);
    setSelectedLotId(lot.id);
  };

  return (
    <BottomSheet
      ref={ref}
      scrollable
      onDismiss={() => {
        setQuantity("1");
        setIsNewLot(false);
        setNewExpirationDate(null);
        setSelectedLotId(mode === "use" ? (lots[0]?.id ?? null) : null);
        adjust.reset();
      }}
    >
      <View className="gap-4">
        <Text variant="title">{title}</Text>

        {lotsQuery.isPending ? (
          <View className="items-center py-6">
            <ActivityIndicator />
          </View>
        ) : lotsQuery.isError ? (
          <Text tone="muted">{getErrorMessage(lotsQuery.error)}</Text>
        ) : (
          <>
            {/* Lot list */}
            {lots.length === 0 && mode === "use" ? (
              <Text tone="muted">No stock to use.</Text>
            ) : (
              <View className="gap-2">
                <Text variant="label" tone="muted">
                  {mode === "use" ? "Use from lot" : "Add to lot"}
                </Text>
                {lots.map((lot) => {
                  const active = !isNewLot && selectedLotId === lot.id;
                  return (
                    <LotOption
                      key={lot.id}
                      active={active}
                      accent={colors.primary}
                      title={
                        lot.expiration_date
                          ? `Exp ${formatMonthYear(lot.expiration_date)}`
                          : "No expiration"
                      }
                      subtitle={`${formatQty(lot.quantity)} on hand`}
                      onPress={() => selectLot(lot)}
                    />
                  );
                })}

                {mode === "add" ? (
                  <LotOption
                    active={isNewLot}
                    accent={colors.primary}
                    title="New lot"
                    subtitle="Add a new expiration batch"
                    icon={<Plus size={18} color={colors.primary} />}
                    onPress={() => {
                      setIsNewLot(true);
                      setSelectedLotId(null);
                    }}
                  />
                ) : null}
              </View>
            )}

            {/* New-lot expiration date (add mode) */}
            {mode === "add" && isNewLot ? (
              <ExpirationDateField
                value={newExpirationDate}
                onChange={setNewExpirationDate}
              />
            ) : null}

            {/* Quantity */}
            <TextInput
              bottomSheet
              label="Quantity"
              keyboardType="decimal-pad"
              value={quantity}
              onChangeText={setQuantity}
            />

            {/* Mutation error */}
            {adjust.isError ? (
              <Text tone="error" variant="bodySmall">
                {getErrorMessage(adjust.error)}
              </Text>
            ) : null}

            <Button
              label={confirmLabel}
              loading={adjust.isPending}
              disabled={validationError !== null}
              icon={
                mode === "use" ? undefined : (
                  <Check size={18} color={colors.primaryForeground} />
                )
              }
              onPress={onConfirm}
            />
          </>
        )}
      </View>
    </BottomSheet>
  );
}

/** One selectable lot row (or the "New lot" row) in the adjust sheet. */
function LotOption({
  active,
  accent,
  title,
  subtitle,
  icon,
  onPress,
}: {
  active: boolean;
  accent: string;
  title: string;
  subtitle: string;
  icon?: React.ReactNode;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className={`flex-row items-center gap-3 rounded-brand-card border px-4 py-3 active:opacity-80 ${
        active ? "border-primary bg-surface-strong" : "border-border bg-card"
      }`}
    >
      {icon ? <View className="shrink-0">{icon}</View> : null}
      <View className="flex-1">
        <Text className="font-semibold">{title}</Text>
        <Text variant="caption" tone="muted">
          {subtitle}
        </Text>
      </View>
      {active ? <Check size={18} color={accent} /> : null}
    </Pressable>
  );
}
