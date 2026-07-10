import { Stack, useRouter } from "expo-router";
import { Plus } from "lucide-react-native";
import { useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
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
  const insets = useSafeAreaInsets();
  const router = useRouter();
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
  const canSave = changes.length > 0 && !saving;

  const onSave = async () => {
    setSaving(true);
    try {
      await Promise.all(
        changes.map((c) =>
          updateLine.mutateAsync({ lineId: c.lineId, payload: c.payload }),
        ),
      );
      toast.show({
        variant: "success",
        title: "Saved",
        message: "Par levels updated",
      });
    } catch (error) {
      toast.show({
        variant: "error",
        title: "Couldn't save",
        message: getErrorMessage(error),
      });
    } finally {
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
      <Stack.Screen
        options={{
          title: "",
          headerRight: () => (
            <Pressable
              onPress={onSave}
              disabled={!canSave}
              accessibilityRole="button"
              accessibilityLabel="Save par levels"
              hitSlop={8}
              className={canSave ? "active:opacity-60" : ""}
            >
              {saving ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <Text
                  tone={canSave ? "primary" : "muted"}
                  className="text-base font-semibold"
                >
                  Save
                </Text>
              )}
            </Pressable>
          ),
        }}
      />

      <ScrollView
        className="flex-1"
        contentContainerClassName="px-6 pt-2 gap-4"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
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
    </View>
  );
}
