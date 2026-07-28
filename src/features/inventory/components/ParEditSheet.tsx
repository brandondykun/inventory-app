import { useEffect, useRef, useState, type Ref } from "react";
import { View } from "react-native";

import { BottomSheet, type BottomSheetRef } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { useThemeColors } from "@/hooks/useThemeColors";
import { getErrorMessage } from "@/lib/api-error";

import {
  useCreateParLineMutation,
  useUpdateParLineMutation,
} from "../mutations";
import {
  diffParLines,
  formatQuantity,
  type ParLineEdit,
} from "../par-template";
import type { OverviewItem, ParTemplateLine } from "../types";
import { ParLineRow } from "./ParLineRow";

export interface ParEditSheetProps {
  ref?: Ref<BottomSheetRef>;
  orgId: string | undefined;
  unitId: string;
  /** The item this par line targets — source of name/unit for the create case. */
  item: OverviewItem;
  /** The existing scoped line (edit mode), or null when none exists (create mode). */
  line: ParTemplateLine | null;
  /** The unit's template id — needed to PATCH an existing line. */
  templateId: string | undefined;
  /** Dismiss the sheet (the parent owns the ref). Called on Save and Cancel. */
  onClose: () => void;
}

/** Seed the working min/par from the line, or 0/0 when creating a new line. */
function seedEdit(line: ParTemplateLine | null): ParLineEdit {
  return line
    ? { par: formatQuantity(line.par_quantity), min: formatQuantity(line.min_quantity) }
    : { par: "0", min: "0" };
}

/**
 * A single-line par editor in a bottom sheet, opened from the Item Details Par
 * row. Edits an existing scoped line (PATCH) or creates one for an item that has
 * no par here yet (POST), then micro-toasts and dismisses. The ParLineRow shows
 * no remove control here. The sheet paints on the app `background` so the
 * `bg-card` row stands out — matching the ParTemplateManager screen.
 */
export function ParEditSheet({
  ref,
  orgId,
  unitId,
  item,
  line,
  templateId,
  onClose,
}: ParEditSheetProps) {
  const colors = useThemeColors();
  const toast = useToast();

  const updateLine = useUpdateParLineMutation(orgId, unitId, templateId);
  const createLine = useCreateParLineMutation(orgId, unitId);

  const [edit, setEdit] = useState<ParLineEdit>(() => seedEdit(line));

  // Reseed the working copy when the line's *saved* quantities change — e.g. after
  // this sheet's own save refetches the template. Keyed on the numeric par/min
  // values (not `updated_at`, which the API may not bump) so a reopened sheet
  // always reflects the latest saved values rather than a stale working copy.
  const signature = line
    ? `${line.id}:${Number(line.par_quantity)}:${Number(line.min_quantity ?? 0)}`
    : "new";
  const [seededSignature, setSeededSignature] = useState(signature);
  if (signature !== seededSignature) {
    setSeededSignature(signature);
    setEdit(seedEdit(line));
  }

  // The sheet library fires `onDismiss` after its close animation and can invoke
  // it with a stale `reset` closure — one captured when `.dismiss()` ran mid-save,
  // before the refetch updated `line`. Read `line` through a ref (updated every
  // render) so reset always seeds from the *latest* saved values. Without this, a
  // save's dismiss reseeds `edit` back to the pre-save value, overwriting the
  // correct render-time reseed, and the reopened sheet shows the old value.
  const lineRef = useRef(line);
  useEffect(() => {
    lineRef.current = line;
  }, [line]);

  const isCreate = line === null;
  const hasUom = !!item.unit_of_measure;
  const saving = updateLine.isPending || createLine.isPending;
  const error = updateLine.error ?? createLine.error;

  // Which fields differ from the saved values, for the same highlight the manager
  // shows. In create mode "saved" is the 0/0 starting point.
  const changed = line
    ? {
        par: Number(edit.par) !== Number(line.par_quantity),
        min: Number(edit.min) !== Number(line.min_quantity ?? 0),
      }
    : { par: Number(edit.par) !== 0, min: Number(edit.min) !== 0 };

  // ParLineRow renders from a line; synthesize a display-only one for create mode
  // from the item so the row shows its name + unit.
  const displayLine: ParTemplateLine = line ?? {
    id: "new",
    item: item.id,
    item_detail: { id: item.id, name: item.name, sku: item.sku },
    par_quantity: "0",
    min_quantity: "0",
    unit_of_measure: item.unit_of_measure?.id ?? "",
    unit_of_measure_detail: item.unit_of_measure ?? {
      id: "",
      abbreviation: "",
      name: "",
    },
    scope_unit: unitId,
    created_at: "",
    updated_at: "",
  };

  const reset = () => {
    setEdit(seedEdit(lineRef.current));
    updateLine.reset();
    createLine.reset();
  };

  const onCancel = () => {
    reset();
    onClose();
  };

  const onSave = async () => {
    try {
      if (line) {
        // Only PATCH when something actually changed; otherwise just close.
        const changes = diffParLines([line], { [line.id]: edit });
        if (changes.length > 0) {
          await updateLine.mutateAsync({
            lineId: line.id,
            payload: changes[0].payload,
          });
        }
      } else {
        if (!item.unit_of_measure) return; // guarded by the disabled Save
        await createLine.mutateAsync({
          item: item.id,
          par_quantity: edit.par,
          min_quantity: edit.min,
          unit_of_measure: item.unit_of_measure.id,
        });
      }
      toast.show({ variant: "success", message: "Saved!", size: "micro" });
      onClose();
    } catch {
      // Error surfaces inline (below); leave the sheet open so Save is actionable.
    }
  };

  return (
    <BottomSheet
      ref={ref}
      backgroundStyle={{ backgroundColor: colors.background }}
      onDismiss={reset}
    >
      <View className="gap-4">
        <Text variant="title">
          {isCreate ? "Set par level" : "Edit par level"}
        </Text>

        <ParLineRow
          line={displayLine}
          edit={edit}
          onChange={setEdit}
          changed={changed}
        />

        {isCreate && !hasUom ? (
          <Text tone="muted" variant="bodySmall">
            This item needs a unit of measure before a par level can be set.
          </Text>
        ) : null}

        {error ? (
          <Text tone="error" variant="bodySmall">
            {getErrorMessage(error)}
          </Text>
        ) : null}

        <View className="flex-row gap-3">
          <View className="flex-1">
            <Button
              label="Cancel"
              variant="secondary"
              disabled={saving}
              onPress={onCancel}
            />
          </View>
          <View className="flex-1">
            <Button
              label="Save"
              loading={saving}
              disabled={isCreate && !hasUom}
              onPress={onSave}
            />
          </View>
        </View>
      </View>
    </BottomSheet>
  );
}
