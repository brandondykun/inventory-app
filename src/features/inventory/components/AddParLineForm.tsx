import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { TextInput } from "@/components/ui/TextInput";
import { useToast } from "@/components/ui/Toast";
import { getErrorMessage } from "@/lib/api-error";

import { useCreateParLineMutation } from "../mutations";
import { buildParLinePayload } from "../par-template";
import { useUnitsOfMeasureQuery } from "../queries";
import { parLineSchema, type ParLineInput } from "../schemas";
import type { Item } from "../types";
import { ItemPicker } from "./ItemPicker";
import { UomPicker } from "./UomPicker";

export interface AddedParLineSummary {
  key: string;
  itemName: string;
  par: string;
  min: string | null;
  unitAbbreviation: string;
}

export interface AddParLineFormProps {
  orgId: string | undefined;
  unitId: string;
  onAdded: (summary: AddedParLineSummary) => void;
  onDone: () => void;
}

const EMPTY: ParLineInput = {
  item: "",
  unitOfMeasure: "",
  par: "",
  min: "",
};

/**
 * Add one item to a par template: pick/create an item, set its target (par) and
 * optional restock threshold (min) + unit. Each Add posts one line and stays on
 * the form (mirrors the stocking flow). New lines are scoped to the unit itself.
 */
export function AddParLineForm({
  orgId,
  unitId,
  onAdded,
  onDone,
}: AddParLineFormProps) {
  const toast = useToast();
  const uomsQuery = useUnitsOfMeasureQuery(orgId);
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);
  const addMutation = useCreateParLineMutation(orgId, unitId);

  const { control, handleSubmit, formState, reset, setValue } =
    useForm<ParLineInput>({
      resolver: zodResolver(parLineSchema),
      defaultValues: EMPTY,
      mode: "onChange",
    });

  const uoms = uomsQuery.data?.results ?? [];

  // Selecting an item pre-fills its default unit of measure (if any).
  const applyItem = (item: Item) => {
    setSelectedItem(item);
    setValue("item", item.id, { shouldValidate: true, shouldDirty: true });
    if (item.default_unit_of_measure) {
      setValue("unitOfMeasure", item.default_unit_of_measure, {
        shouldValidate: true,
      });
    }
  };

  const uomLabel = (id: string) => {
    const uom = uoms.find((u) => u.id === id);
    return uom?.abbreviation || uom?.name || "";
  };

  const submit = handleSubmit((values) => {
    addMutation.mutate(buildParLinePayload(values), {
      onSuccess: () => {
        const min = values.min.trim();
        onAdded({
          key: `${values.item}-${Date.now()}`,
          itemName: selectedItem?.name ?? "Item",
          par: values.par.trim(),
          min: min === "" ? null : min,
          unitAbbreviation: uomLabel(values.unitOfMeasure),
        });
        reset(EMPTY);
        setSelectedItem(null);
        toast.show({
          variant: "success",
          title: "Added",
          message: "Item added to the par template",
        });
      },
    });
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
            name="par"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                label="Target (par)"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={formState.errors.par?.message}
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
              />
            )}
          />
        </View>
      </View>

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

      {addMutation.isError ? (
        <Text variant="bodySmall" tone="error">
          {getErrorMessage(addMutation.error)}
        </Text>
      ) : null}

      <View className="gap-3">
        <Button
          label="Add to template"
          onPress={submit}
          loading={addMutation.isPending}
          disabled={!formState.isValid || !orgId}
        />
        <Button label="Done" variant="secondary" onPress={onDone} />
      </View>
    </View>
  );
}
