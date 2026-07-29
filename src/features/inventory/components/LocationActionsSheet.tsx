import { Trash2 } from "lucide-react-native";
import { useState, type Ref } from "react";
import { View } from "react-native";

import { EditIcon } from "@/components/icons";
import { BottomSheet, type BottomSheetRef } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/hooks/useThemeColors";
import { getErrorMessage } from "@/lib/api-error";

import { LOCATION_DELETE_WARNING } from "../location-delete-copy";
import { useDeleteInventoryUnitMutation } from "../mutations";

export interface LocationActionsSheetProps {
  ref?: Ref<BottomSheetRef>;
  orgId: string | undefined;
  unitId: string;
  /** The unit's parent id (for cache invalidation); null for a top-level location. */
  parent: string | null;
  /** Called when Edit is tapped so the parent can dismiss + open the editor. */
  onEdit: () => void;
  /** Called after a successful delete so the parent can dismiss + navigate back. */
  onDeleted: () => void;
}

/**
 * Two-step actions sheet for a location. Step 1 lists the available actions (edit, delete);
 * tapping Delete swaps the sheet content in place to a cascade-aware confirm (Cancel / Delete).
 * Owns the delete mutation and reports success via `onDeleted`. Dismissing the sheet resets it
 * to step 1 so it reopens clean. No `Alert.alert` — this is web-safe, matching EditItemScreen.
 */
export function LocationActionsSheet({
  ref,
  orgId,
  unitId,
  parent,
  onEdit,
  onDeleted,
}: LocationActionsSheetProps) {
  const colors = useThemeColors();
  const deleteMutation = useDeleteInventoryUnitMutation(orgId);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setConfirming(false);
    setError(null);
    deleteMutation.reset();
  };

  const onConfirmDelete = () => {
    setError(null);
    deleteMutation.mutate(
      { unitId, parent },
      {
        onSuccess: () => onDeleted(),
        onError: (err) => setError(getErrorMessage(err)),
      },
    );
  };

  return (
    <BottomSheet ref={ref} onDismiss={reset}>
      {confirming ? (
        <View className="gap-4">
          <Text variant="title" className="font-semibold">
            Delete this location?
          </Text>
          <Text tone="muted">{LOCATION_DELETE_WARNING}</Text>
          {error ? (
            <Text variant="bodySmall" tone="error">
              {error}
            </Text>
          ) : null}
          <View className="flex-row gap-3">
            <View className="flex-1">
              <Button
                label="Cancel"
                variant="tonal"
                onPress={() => setConfirming(false)}
                disabled={deleteMutation.isPending}
              />
            </View>
            <View className="flex-1">
              <Button
                label="Delete"
                variant="danger"
                onPress={onConfirmDelete}
                loading={deleteMutation.isPending}
              />
            </View>
          </View>
        </View>
      ) : (
        <View className="gap-3">
          <Button
            label={parent ? "Edit sub-unit" : "Edit location"}
            variant="tonal"
            icon={<EditIcon size={18} color={colors.textMain} />}
            onPress={onEdit}
          />
          <Button
            label="Delete location"
            variant="danger"
            icon={<Trash2 size={18} color={colors.error} />}
            onPress={() => {
              setError(null);
              setConfirming(true);
            }}
          />
        </View>
      )}
    </BottomSheet>
  );
}
