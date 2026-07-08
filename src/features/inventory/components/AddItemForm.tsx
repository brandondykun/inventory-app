import { zodResolver } from "@hookform/resolvers/zod";
import { useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { TextInput } from "@/components/ui/TextInput";
import { useToast } from "@/components/ui/Toast";
import { getErrorMessage } from "@/lib/api-error";

import { buildAdjustmentPayload, toIsoDateString } from "../adjustment-payload";
import { useCreateStockAdjustmentMutation } from "../mutations";
import { useUnitsOfMeasureQuery } from "../queries";
import { stockAdjustmentSchema, type StockAdjustmentInput } from "../schemas";
import type { Item, UnitOfMeasure } from "../types";
import { CreateItemSheet, type CreateItemSheetRef } from "./CreateItemSheet";
import { CreateUomSheet, type CreateUomSheetRef } from "./CreateUomSheet";
import { ExpirationDateField } from "./ExpirationDateField";
import { ItemPicker } from "./ItemPicker";
import { UomPicker } from "./UomPicker";

export interface AddedItemSummary {
  key: string;
  itemName: string;
  quantity: string;
  unitAbbreviation: string;
  expirationDate: string | null;
}

export interface AddItemFormProps {
  orgId: string | undefined;
  unitId: string;
  onAdded: (summary: AddedItemSummary) => void;
  onDone: () => void;
}

const EMPTY: StockAdjustmentInput = {
  item: "",
  quantity: "",
  unitOfMeasure: "",
  tracksExpiration: false,
  expirationDate: null,
};

/** The stocking form: pick/create an item, set quantity + unit, and (when the
 *  item tracks expiration) a date; each Add posts one stock adjustment. */
export function AddItemForm({
  orgId,
  unitId,
  onAdded,
  onDone,
}: AddItemFormProps) {
  const toast = useToast();
  const uomsQuery = useUnitsOfMeasureQuery(orgId);
  // The picker owns the item search/query; the form only tracks the chosen item
  // (for the field label, the session summary, and default-unit prefill).
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);
  const addMutation = useCreateStockAdjustmentMutation(orgId, unitId);
  const itemSheetRef = useRef<CreateItemSheetRef>(null);
  const uomSheetRef = useRef<CreateUomSheetRef>(null);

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
  };

  const handleUomCreated = (uom: UnitOfMeasure) =>
    setValue("unitOfMeasure", uom.id, {
      shouldValidate: true,
      shouldDirty: true,
    });

  const uomLabel = (id: string) => {
    const uom = uoms.find((u) => u.id === id);
    return uom?.abbreviation || uom?.name || "";
  };

  const submit = handleSubmit((values) => {
    addMutation.mutate(buildAdjustmentPayload(values), {
      onSuccess: () => {
        onAdded({
          key: `${values.item}-${Date.now()}`,
          itemName: selectedItem?.name ?? "Item",
          quantity: values.quantity.trim(),
          unitAbbreviation: uomLabel(values.unitOfMeasure),
          expirationDate:
            values.tracksExpiration && values.expirationDate
              ? toIsoDateString(values.expirationDate)
              : null,
        });
        reset(EMPTY);
        setSelectedItem(null);
        toast.show({
          variant: "success",
          title: "Added",
          message: "Item added to this location",
        });
      },
    });
  });

  return (
    <>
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
              onCreateItem={() => itemSheetRef.current?.present()}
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
                  value={value}
                  onChange={onChange}
                  unitsOfMeasure={uoms}
                  isPending={uomsQuery.isPending && !!orgId}
                  isError={uomsQuery.isError}
                  error={formState.errors.unitOfMeasure?.message}
                  onCreateUom={() => uomSheetRef.current?.present()}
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

        {addMutation.isError ? (
          <Text variant="bodySmall" tone="error">
            {getErrorMessage(addMutation.error)}
          </Text>
        ) : null}

        <View className="gap-3">
          <Button
            label="Add to location"
            onPress={submit}
            loading={addMutation.isPending}
            disabled={!formState.isValid || !orgId}
          />
          <Button label="Done" variant="secondary" onPress={onDone} />
        </View>
      </View>

      <CreateItemSheet ref={itemSheetRef} orgId={orgId} onCreated={applyItem} />
      <CreateUomSheet
        ref={uomSheetRef}
        orgId={orgId}
        onCreated={handleUomCreated}
      />
    </>
  );
}
