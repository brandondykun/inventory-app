import { zodResolver } from "@hookform/resolvers/zod";
import { router } from "expo-router";
import { User } from "lucide-react-native";
import { Controller, useForm } from "react-hook-form";
import { View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { TextInput } from "@/components/ui/TextInput";
import { useAuth } from "@/features/auth";
import { useThemeColors } from "@/hooks/useThemeColors";
import { getErrorMessage } from "@/lib/api-error";

import { useUpdateProfileMutation } from "../mutations";
import { editProfileSchema, type EditProfileInput } from "../schemas";

/** Edit the signed-in user's name. Saving updates the cached user and pops. */
export function EditProfileForm() {
  const colors = useThemeColors();
  const { user } = useAuth();
  const updateMutation = useUpdateProfileMutation();
  const { control, handleSubmit, formState } = useForm<EditProfileInput>({
    resolver: zodResolver(editProfileSchema),
    defaultValues: {
      first_name: user?.first_name ?? "",
      last_name: user?.last_name ?? "",
    },
  });

  const onSubmit = handleSubmit((values) => {
    updateMutation.mutate(values, {
      onSuccess: () => {
        if (router.canGoBack()) router.back();
        else router.replace("/(protected)/(tab3)");
      },
    });
  });

  return (
    <View className="gap-6">
      <View className="gap-4">
        <Controller
          control={control}
          name="first_name"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              label="First name"
              icon={<User size={16} color={colors.textMuted} />}
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={formState.errors.first_name?.message}
              placeholder="Jane"
              autoCapitalize="words"
              autoComplete="given-name"
              textContentType="givenName"
            />
          )}
        />
        <Controller
          control={control}
          name="last_name"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              label="Last name"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={formState.errors.last_name?.message}
              placeholder="Doe"
              autoCapitalize="words"
              autoComplete="family-name"
              textContentType="familyName"
              returnKeyType="go"
              onSubmitEditing={onSubmit}
            />
          )}
        />
      </View>

      {updateMutation.isError ? (
        <Text variant="bodySmall" tone="error">
          {getErrorMessage(updateMutation.error)}
        </Text>
      ) : null}

      <Button
        label="Save changes"
        onPress={onSubmit}
        loading={updateMutation.isPending}
      />
    </View>
  );
}
