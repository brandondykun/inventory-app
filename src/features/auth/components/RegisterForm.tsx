import { zodResolver } from "@hookform/resolvers/zod";
import { Lock, Mail, User } from "lucide-react-native";
import { Controller, useForm } from "react-hook-form";
import { View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { TextInput } from "@/components/ui/TextInput";
import { useThemeColors } from "@/hooks/useThemeColors";
import { getErrorMessage } from "@/lib/api-error";

import { useRegisterMutation } from "../mutations";
import { registerSchema, type RegisterInput } from "../schemas";

/** Sign-up form. Submitting registers the account and signs the user in. */
export function RegisterForm() {
  const colors = useThemeColors();
  const registerMutation = useRegisterMutation();
  const { control, handleSubmit, formState } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      first_name: "",
      last_name: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  const onSubmit = handleSubmit((values) => {
    // register() signs the user in, so the guards redirect automatically.
    registerMutation.mutate(values);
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
            />
          )}
        />
        <Controller
          control={control}
          name="email"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              label="Email"
              icon={<Mail size={16} color={colors.textMuted} />}
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={formState.errors.email?.message}
              placeholder="you@example.com"
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              textContentType="emailAddress"
            />
          )}
        />
        <Controller
          control={control}
          name="password"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              label="Password"
              icon={<Lock size={16} color={colors.textMuted} />}
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={formState.errors.password?.message}
              placeholder="••••••••"
              secureTextEntry
              autoComplete="new-password"
              textContentType="newPassword"
            />
          )}
        />
        <Controller
          control={control}
          name="confirmPassword"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              label="Confirm password"
              icon={<Lock size={16} color={colors.textMuted} />}
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={formState.errors.confirmPassword?.message}
              placeholder="••••••••"
              secureTextEntry
              autoComplete="new-password"
              textContentType="newPassword"
              returnKeyType="go"
              onSubmitEditing={onSubmit}
            />
          )}
        />
      </View>

      {registerMutation.isError ? (
        <Text variant="bodySmall" tone="error">
          {getErrorMessage(registerMutation.error)}
        </Text>
      ) : null}

      <Button
        label="Create account"
        onPress={onSubmit}
        loading={registerMutation.isPending}
      />
    </View>
  );
}
