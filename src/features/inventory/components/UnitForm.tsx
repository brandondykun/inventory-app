import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";

import { UnitFormFields } from "./UnitFormFields";
import { unitFormSchema, type UnitFormInput } from "../schemas";
import type { UnitLevel } from "../types";

export interface UnitFormValues {
  name: string;
  unitType: string;
  description?: string;
}

export interface UnitFormProps {
  orgId: string | undefined;
  level: UnitLevel;
  introCopy: string;
  nameLabel: string;
  namePlaceholder: string;
  submitLabel: string;
  submitting: boolean;
  errorMessage?: string | null;
  onSubmit: (values: UnitFormValues) => void;
}

/** Create-a-unit form: intro copy, the shared unit fields, and a submit button.
 *  Powers both create-location and create-subdivision. Editing an existing unit
 *  uses the same fields via `UnitFormFields`, but owns its own form (see
 *  `EditLocationScreen`), because its save control lives outside the scroll view. */
export function UnitForm({
  orgId,
  level,
  introCopy,
  nameLabel,
  namePlaceholder,
  submitLabel,
  submitting,
  errorMessage,
  onSubmit,
}: UnitFormProps) {
  const { control, handleSubmit, formState, setValue } = useForm<UnitFormInput>({
    resolver: zodResolver(unitFormSchema),
    defaultValues: { unitType: "", name: "", description: "" },
    mode: "onChange",
  });

  const submit = handleSubmit((values) => {
    const description = values.description?.trim();
    onSubmit({
      name: values.name.trim(),
      unitType: values.unitType,
      ...(description ? { description } : {}),
    });
  });

  return (
    <View className="w-full max-w-md gap-6 self-center">
      <Text tone="muted">{introCopy}</Text>

      <UnitFormFields
        orgId={orgId}
        level={level}
        control={control}
        errors={formState.errors}
        setValue={setValue}
        nameLabel={nameLabel}
        namePlaceholder={namePlaceholder}
      />

      {errorMessage ? (
        <Text variant="bodySmall" tone="error">
          {errorMessage}
        </Text>
      ) : null}

      <Button
        label={submitLabel}
        onPress={submit}
        loading={submitting}
        disabled={!formState.isValid || !orgId}
      />
    </View>
  );
}
