import { Stack, useRouter } from "expo-router";
import { Plus } from "lucide-react-native";
import { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";

import { Button } from "@/components/ui/Button";
import {
  FLOATING_CLOSE_CLEARANCE,
  FloatingCloseButton,
} from "@/components/ui/FloatingCloseButton";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { useModalDismiss } from "@/hooks/useModalDismiss";
import { useThemeColors } from "@/hooks/useThemeColors";
import { getErrorMessage } from "@/lib/api-error";

import {
  useDeleteParLineMutation,
  useUpdateParLineMutation,
} from "../mutations";
import {
  diffParLines,
  formatQuantity,
  type ParLineEdit,
} from "../par-template";
import type { ParTemplateLine } from "../types";
import { ParLineRow } from "./ParLineRow";

export interface ParTemplateManagerProps {
  orgId: string | undefined;
  unitId: string;
  unitName?: string;
  /** The root template's id — used to PATCH/DELETE the scoped lines below. */
  templateId: string;
  /** Lines scoped to this unit (already filtered by the container). */
  lines: ParTemplateLine[];
}

/** Seed the editable working copy from the server lines (formatted for display). */
function seedEdits(lines: ParTemplateLine[]): Record<string, ParLineEdit> {
  return Object.fromEntries(
    lines.map((line) => [
      line.id,
      {
        par: formatQuantity(line.par_quantity),
        min: formatQuantity(line.min_quantity),
      },
    ]),
  );
}

/**
 * The populated par-template screen: an editable list of lines with a batched
 * header Save (PATCHes every changed line at once), plus add/remove. Min/par
 * edits live in local `edits` and are diffed against the server on Save; the
 * working copy reseeds whenever the server lines change (after any write).
 */
export function ParTemplateManager({
  orgId,
  unitId,
  unitName,
  templateId,
  lines,
}: ParTemplateManagerProps) {
  const colors = useThemeColors();
  const router = useRouter();
  const dismiss = useModalDismiss();
  const toast = useToast();

  const updateLine = useUpdateParLineMutation(orgId, unitId, templateId);
  const deleteLine = useDeleteParLineMutation(orgId, unitId, templateId);

  const [edits, setEdits] = useState<Record<string, ParLineEdit>>(() =>
    seedEdits(lines),
  );
  const [saving, setSaving] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);

  // Reseed the working copy when the server lines actually change (add, remove,
  // or a successful save's refetch) — keyed on each line's id + updated_at. This
  // is the "adjust state during render" pattern: comparing to a stored signature
  // and resetting inline, rather than an effect that would cascade a re-render.
  const signature = lines.map((l) => `${l.id}:${l.updated_at}`).join("|");
  const [seededSignature, setSeededSignature] = useState(signature);
  if (signature !== seededSignature) {
    setSeededSignature(signature);
    setEdits(seedEdits(lines));
  }

  const changes = useMemo(() => diffParLines(lines, edits), [lines, edits]);
  const hasChanges = changes.length > 0;

  // Derive per-field highlight flags and a changed-field count from the same diff
  // that Save iterates over, so what's highlighted always matches what gets saved.
  // A line's payload holds only the changed fields, so its keys are the flags and
  // their total (min + par counted separately) is the count on the save pill.
  const { changedByLine, changedFieldCount } = useMemo(() => {
    const map: Record<string, { par: boolean; min: boolean }> = {};
    let count = 0;
    for (const change of changes) {
      const par = change.payload.par_quantity !== undefined;
      const min = change.payload.min_quantity !== undefined;
      map[change.lineId] = { par, min };
      count += Number(par) + Number(min);
    }
    return { changedByLine: map, changedFieldCount: count };
  }, [changes]);

  // The floating pill is the single primary action for this screen: "Close" when
  // there's nothing to save, "Save & close" when there are pending edits. In the
  // dirty case it PATCHes every changed line at once, then dismisses on success;
  // on failure it stays put (saving reset) so the error toast is actionable.
  // This replaces the easy-to-miss header "Save" link the screen used to carry.
  const onCloseOrSave = async () => {
    if (!hasChanges) {
      dismiss();
      return;
    }
    setSaving(true);
    try {
      await Promise.all(
        changes.map((c) =>
          updateLine.mutateAsync({ lineId: c.lineId, payload: c.payload }),
        ),
      );
      toast.show({ variant: "success", message: "Saved!", size: "micro" });
      dismiss();
    } catch (error) {
      toast.show({
        variant: "error",
        title: "Couldn't save",
        message: getErrorMessage(error),
      });
      setSaving(false);
    }
  };

  const onRemove = (lineId: string) => {
    setRemovingId(lineId);
    deleteLine.mutate(lineId, {
      onError: (error) =>
        toast.show({
          variant: "error",
          title: "Couldn't remove",
          message: getErrorMessage(error),
        }),
      onSettled: () => setRemovingId(null),
    });
  };

  const goAddItem = () =>
    router.push({
      pathname: "/locations/add-par-item",
      params: { id: unitId, name: unitName ?? "" },
    });

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen options={{ title: "" }} />

      <ScrollView
        className="flex-1"
        contentContainerClassName="px-6 pt-2 gap-4"
        contentContainerStyle={{ paddingBottom: FLOATING_CLOSE_CLEARANCE }}
        showsVerticalScrollIndicator={false}
      >
        <View className="gap-1.5">
          <Text variant="h1">Par Levels</Text>
          <Text tone="muted" variant="bodyLarge">
            Set a min (restock threshold) and par (ideal quantity) for each
            item. Counts are checked against these to flag what needs
            restocking.
          </Text>
        </View>

        <View className="gap-3">
          {lines.map((line) => (
            <ParLineRow
              key={line.id}
              line={line}
              edit={
                edits[line.id] ?? {
                  par: formatQuantity(line.par_quantity),
                  min: formatQuantity(line.min_quantity),
                }
              }
              onChange={(edit) =>
                setEdits((prev) => ({ ...prev, [line.id]: edit }))
              }
              onRemove={() => onRemove(line.id)}
              removing={removingId === line.id}
              changed={changedByLine[line.id]}
            />
          ))}
        </View>

        <Button
          label="Add item"
          variant="tonal"
          icon={<Plus size={20} color={colors.textMain} />}
          onPress={goAddItem}
        />
      </ScrollView>

      <FloatingCloseButton
        label={hasChanges ? "Save & close" : "Close"}
        count={changedFieldCount}
        loading={saving}
        onPress={onCloseOrSave}
      />
    </View>
  );
}
