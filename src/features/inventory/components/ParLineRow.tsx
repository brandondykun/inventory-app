import { Trash2 } from "lucide-react-native";
import { ActivityIndicator, Pressable, View } from "react-native";

import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/hooks/useThemeColors";

import type { ParLineEdit } from "../par-template";
import type { ParTemplateLine } from "../types";
import { QuantityStepper } from "./QuantityStepper";

export interface ParLineRowProps {
  line: ParTemplateLine;
  /** Working (possibly edited) min/par values for this line. */
  edit: ParLineEdit;
  onChange: (edit: ParLineEdit) => void;
  onRemove: () => void;
  removing?: boolean;
  /** Which of this line's fields differ from the saved values (for highlighting). */
  changed?: { par: boolean; min: boolean };
}

/**
 * One editable par line: item name + unit, with MIN (restock threshold) and PAR
 * (target) steppers and a remove control. Edits are lifted to the manager, which
 * batches them under the header Save; removal happens immediately.
 */
export function ParLineRow({
  line,
  edit,
  onChange,
  onRemove,
  removing = false,
  changed,
}: ParLineRowProps) {
  const colors = useThemeColors();
  const uom = line.unit_of_measure_detail?.abbreviation;

  return (
    <View className="gap-3 rounded-brand-card border border-border bg-card p-4">
      <View className="flex-row items-start justify-between gap-3">
        <View className="flex-1">
          <Text variant="title" numberOfLines={2}>
            {line.item_detail?.name ?? "Item"}
          </Text>
          {uom ? (
            <Text variant="bodySmall" tone="muted">
              per {uom}
            </Text>
          ) : null}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Remove ${line.item_detail?.name ?? "item"}`}
          onPress={onRemove}
          disabled={removing}
          hitSlop={8}
          className="p-1 active:opacity-60"
        >
          {removing ? (
            <ActivityIndicator size="small" color={colors.textMuted} />
          ) : (
            <Trash2 size={18} color={colors.textMuted} />
          )}
        </Pressable>
      </View>

      <View className="flex-row gap-3">
        <View className="flex-1">
          <QuantityStepper
            label="MIN"
            tone="warning"
            value={edit.min}
            onChange={(min) => onChange({ ...edit, min })}
            disabled={removing}
            changed={changed?.min}
          />
        </View>
        <View className="flex-1">
          <QuantityStepper
            label="PAR"
            tone="primary"
            value={edit.par}
            onChange={(par) => onChange({ ...edit, par })}
            disabled={removing}
            changed={changed?.par}
          />
        </View>
      </View>
    </View>
  );
}
