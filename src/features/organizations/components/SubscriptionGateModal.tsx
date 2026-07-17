import { Sparkles } from "lucide-react-native";
import { type Ref } from "react";
import { View } from "react-native";

import { BottomSheet, type BottomSheetRef } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/hooks/useThemeColors";

import type { GateCopy } from "../subscription-gate-copy";

export interface SubscriptionGateModalProps {
  ref?: Ref<BottomSheetRef>;
  /** Copy for the current gate; null before the first open. */
  copy: GateCopy | null;
  /** Current usage / limit for the "X of Y used" line (optional). */
  usage?: number;
  limit?: number | null;
  onUpgrade: () => void;
  onDismiss: () => void;
}

/**
 * Presentational upgrade gate. Fully controlled — no data hooks — so the
 * always-mounted provider that renders it never triggers a subscription fetch.
 * Present/dismiss imperatively via the forwarded `ref`.
 */
export function SubscriptionGateModal({
  ref,
  copy,
  usage,
  limit,
  onUpgrade,
  onDismiss,
}: SubscriptionGateModalProps) {
  const colors = useThemeColors();
  const showUsage = typeof usage === "number" && typeof limit === "number";

  return (
    <BottomSheet ref={ref}>
      <View className="items-center gap-3">
        <Sparkles size={40} color={colors.primary} />
        <Text variant="h4" className="text-center">
          {copy?.title}
        </Text>
        <Text variant="body" tone="muted" className="text-center">
          {copy?.body}
        </Text>
        {showUsage ? (
          <Text variant="bodySmall" tone="muted" className="text-center">
            {usage} of {limit} used
          </Text>
        ) : null}
      </View>
      <View className="mt-6 gap-3">
        <Button
          label={copy?.upgradeLabel ?? "Upgrade plan"}
          variant="primary"
          onPress={onUpgrade}
        />
        <Button
          label={copy?.dismissLabel ?? "Not now"}
          variant="ghost"
          onPress={onDismiss}
        />
      </View>
    </BottomSheet>
  );
}
