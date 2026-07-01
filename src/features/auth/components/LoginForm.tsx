import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { TextInput } from "@/components/ui/TextInput";
import { getErrorMessage } from "@/lib/api-error";

import { useLoginMutation } from "../mutations";
import { loginSchema, type LoginInput } from "../schemas";

/** Email/password login form. Submitting signs the user in via the mutation. */
export function LoginForm() {
  const loginMutation = useLoginMutation();
  const { control, handleSubmit, formState } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = handleSubmit((values) => {
    // On success the root layout's guards redirect to the protected stack.
    loginMutation.mutate(values);
  });

  return (
    <View className="gap-6">
      <View className="gap-4">
        <Controller
          control={control}
          name="email"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              label="Email"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={formState.errors.email?.message}
              placeholder="you@example.com"
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              textContentType="emailAddress"
              returnKeyType="next"
            />
          )}
        />
        <Controller
          control={control}
          name="password"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              label="Password"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={formState.errors.password?.message}
              placeholder="••••••••"
              secureTextEntry
              autoComplete="current-password"
              textContentType="password"
              returnKeyType="go"
              onSubmitEditing={onSubmit}
            />
          )}
        />
      </View>

      {loginMutation.isError ? (
        <Text variant="bodySmall" tone="error">
          {getErrorMessage(loginMutation.error)}
        </Text>
      ) : null}

      <Button
        label="Log in"
        onPress={onSubmit}
        loading={loginMutation.isPending}
      />
    </View>
  );
}
