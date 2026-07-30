import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { TextInput } from "@/components/ui/TextInput";
import { useToast } from "@/components/ui/Toast";
import { getErrorMessage } from "@/lib/api-error";

import { buildAdjustmentPayload, toIsoDateString } from "../adjustment-payload";
import {
  useCreateParLineMutation,
  useCreateStockAdjustmentMutation,
  useUpdateParLineMutation,
} from "../mutations";
import { formatQuantity, resolveParWrite } from "../par-template";
import { useUnitParTemplateQuery, useUnitsOfMeasureQuery } from "../queries";
import { stockAdjustmentSchema, type StockAdjustmentInput } from "../schemas";
import type { Item } from "../types";
import { ExpirationDateField } from "./ExpirationDateField";
import { ItemPicker } from "./ItemPicker";
import { UomPicker } from "./UomPicker";

export interface AddedItemSummary {
  key: string;
  itemName: string;
  quantity: string;
  unitAbbreviation: string;
  expirationDate: string | null;
  /** The par written by this add, or null when no par write happened. */
  par: string | null;
  /** The min written alongside that par, or null when unset. */
  min: string | null;
}

export interface AddItemFormProps {
  orgId: string | undefined;
  unitId: string;
  onAdded: (summary: AddedItemSummary) => void;
}

const EMPTY: StockAdjustmentInput = {
  item: "",
  quantity: "",
  unitOfMeasure: "",
  tracksExpiration: false,
  expirationDate: null,
  par: "",
  min: "",
  hasExistingPar: false,
};

/** The stocking form: pick/create an item, set quantity + unit, and (when the
 *  item tracks expiration) a date; each Add posts one stock adjustment. */
export function AddItemForm({ orgId, unitId, onAdded }: AddItemFormProps) {
  const toast = useToast();
  const uomsQuery = useUnitsOfMeasureQuery(orgId);
  // The picker owns the item search/query; the form only tracks the chosen item
  // (for the field label, the session summary, and default-unit prefill).
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);
  const addMutation = useCreateStockAdjustmentMutation(orgId, unitId);
  // The unit's par template, read so selecting an item can prefill a par level it
  // already has here (one unpaginated fetch, cached and invalidated by the par
  // mutations below).
  const templateQuery = useUnitParTemplateQuery(orgId, unitId);
  // Derived, not snapshotted: the template refetch after a par write lands
  // asynchronously, so a value captured at item-selection time can be stale by
  // submit — and a stale null would POST a duplicate instead of PATCHing.
  const existingLine = useMemo(
    () =>
      selectedItem
        ? (templateQuery.data?.lines.find(
            (l) => l.item === selectedItem.id && l.scope_unit === unitId,
          ) ?? null)
        : null,
    [selectedItem, templateQuery.data, unitId],
  );
  // A par write that failed *after* the stock add succeeded — surfaced inline
  // rather than thrown away, since the stock really was added.
  const [parWarning, setParWarning] = useState<string | null>(null);
  const createParLine = useCreateParLineMutation(orgId, unitId);
  const updateParLine = useUpdateParLineMutation(
    orgId,
    unitId,
    templateQuery.data?.id,
  );

  const { control, handleSubmit, formState, reset, setValue, watch } =
    useForm<StockAdjustmentInput>({
      resolver: zodResolver(stockAdjustmentSchema),
      defaultValues: EMPTY,
      mode: "onChange",
    });

  const uoms = uomsQuery.data?.results ?? [];
  const tracksExpiration = watch("tracksExpiration");

  // Selecting an item (from the picker or inline-create) derives its expiration
  // behaviour and pre-fills its default unit.
  const applyItem = (item: Item) => {
    setSelectedItem(item);
    // A par failure from a previous add no longer applies to this new pick.
    setParWarning(null);
    setValue("item", item.id, { shouldValidate: true, shouldDirty: true });
    setValue("tracksExpiration", item.tracks_expiration, {
      shouldValidate: true,
    });
    if (!item.tracks_expiration) {
      setValue("expirationDate", null, { shouldValidate: true });
    }
    if (item.default_unit_of_measure) {
      setValue("unitOfMeasure", item.default_unit_of_measure, {
        shouldValidate: true,
      });
    }
    // An item can already have a par level here (set in a previous session or from
    // Item Details). Prefill it so the fields show the current target instead of
    // inviting a duplicate, and so submit PATCHes rather than POSTs.
    const line =
      templateQuery.data?.lines.find(
        (l) => l.item === item.id && l.scope_unit === unitId,
      ) ?? null;
    setValue("hasExistingPar", line !== null, { shouldValidate: true });
    setValue("par", line ? formatQuantity(line.par_quantity) : "", {
      shouldValidate: true,
    });
    setValue(
      "min",
      line && line.min_quantity !== null ? formatQuantity(line.min_quantity) : "",
      { shouldValidate: true },
    );
  };

  const uomLabel = (id: string) => {
    const uom = uoms.find((u) => u.id === id);
    return uom?.abbreviation || uom?.name || "";
  };

  // Stock first — it's what this screen is for — then the par write, so a par
  // failure can never cost the user a stock add they already made.
  const submit = handleSubmit(async (values) => {
    setParWarning(null);
    try {
      await addMutation.mutateAsync(buildAdjustmentPayload(values));
    } catch {
      return; // addMutation.isError renders the message below.
    }

    const intent = resolveParWrite({
      item: values.item,
      unitOfMeasure: values.unitOfMeasure,
      par: values.par,
      min: values.min,
      existingLine,
    });

    let parWritten = false;
    try {
      if (intent.kind === "create") {
        await createParLine.mutateAsync(intent.payload);
        parWritten = true;
      } else if (intent.kind === "update") {
        await updateParLine.mutateAsync({
          lineId: intent.lineId,
          payload: intent.payload,
        });
        parWritten = true;
      }
    } catch (error) {
      setParWarning(getErrorMessage(error));
    }

    const min = values.min.trim();
    onAdded({
      key: `${values.item}-${Date.now()}`,
      itemName: selectedItem?.name ?? "Item",
      quantity: values.quantity.trim(),
      unitAbbreviation: uomLabel(values.unitOfMeasure),
      expirationDate:
        values.tracksExpiration && values.expirationDate
          ? toIsoDateString(values.expirationDate)
          : null,
      par: parWritten ? values.par.trim() : null,
      min: parWritten && min !== "" ? min : null,
    });
    // Reset even when the par write failed: the stock add landed, and a populated
    // form invites a second one.
    reset(EMPTY);
    setSelectedItem(null);
    toast.show({ variant: "success", message: "Added!", size: "micro" });
  });

  return (
    <View className="gap-4">
      <Controller
        control={control}
        name="item"
        render={({ field: { value } }) => (
          <ItemPicker
            orgId={orgId}
            value={value}
            selectedLabel={selectedItem?.name ?? null}
            onChange={applyItem}
            error={formState.errors.item?.message}
          />
        )}
      />

      <View className="flex-row gap-3">
        <View className="flex-1">
          <Controller
            control={control}
            name="quantity"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                label="Quantity"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={formState.errors.quantity?.message}
                placeholder="0"
                keyboardType="decimal-pad"
                returnKeyType="next"
              />
            )}
          />
        </View>
        <View className="flex-1">
          <Controller
            control={control}
            name="unitOfMeasure"
            render={({ field: { onChange, value } }) => (
              <UomPicker
                orgId={orgId}
                value={value}
                onChange={onChange}
                unitsOfMeasure={uoms}
                isPending={uomsQuery.isPending && !!orgId}
                isError={uomsQuery.isError}
                error={formState.errors.unitOfMeasure?.message}
              />
            )}
          />
        </View>
      </View>

      {tracksExpiration ? (
        <Controller
          control={control}
          name="expirationDate"
          render={({ field: { onChange, value } }) => (
            <ExpirationDateField
              value={value}
              onChange={onChange}
              error={formState.errors.expirationDate?.message}
            />
          )}
        />
      ) : null}

      <View className="gap-2">
        <View className="flex-row items-baseline justify-between">
          <Text variant="overline" tone="muted">
            Par level (optional)
          </Text>
          <Text variant="caption" tone="muted">
            Uses the unit above
          </Text>
        </View>
        <View className="flex-row gap-3">
          <View className="flex-1">
            <Controller
              control={control}
              name="par"
              render={({ field: { onChange, onBlur, value } }) => (
                <TextInput
                  label="Target (par)"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={formState.errors.par?.message}
                  placeholder="Optional"
                  keyboardType="decimal-pad"
                  returnKeyType="next"
                  editable={!templateQuery.isPending}
                />
              )}
            />
          </View>
          <View className="flex-1">
            <Controller
              control={control}
              name="min"
              render={({ field: { onChange, onBlur, value } }) => (
                <TextInput
                  label="Restock at (min)"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={formState.errors.min?.message}
                  placeholder="Optional"
                  keyboardType="decimal-pad"
                  returnKeyType="done"
                  editable={!templateQuery.isPending}
                />
              )}
            />
          </View>
        </View>
      </View>

      {addMutation.isError ? (
        <Text variant="bodySmall" tone="error">
          {getErrorMessage(addMutation.error)}
        </Text>
      ) : null}

      {parWarning ? (
        <Text variant="bodySmall" tone="warning">
          Added, but the par level couldn&apos;t be saved. {parWarning}
        </Text>
      ) : null}

      <Button
        label="Add to location"
        onPress={submit}
        loading={
          addMutation.isPending ||
          createParLine.isPending ||
          updateParLine.isPending
        }
        disabled={!formState.isValid || !orgId}
      />
    </View>
  );
}
