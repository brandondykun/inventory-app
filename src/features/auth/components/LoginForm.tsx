import { zodResolver } from "@hookform/resolvers/zod";
import { Lock, Mail } from "lucide-react-native";
import { Controller, useForm } from "react-hook-form";
import { Pressable, View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { TextInput } from "@/components/ui/TextInput";
import { useThemeColors } from "@/hooks/useThemeColors";
import { getErrorMessage } from "@/lib/api-error";

import { useLoginMutation } from "../mutations";
import { loginSchema, type LoginInput } from "../schemas";

/** Email/password login form. Submitting signs the user in via the mutation. */
export function LoginForm() {
  const colors = useThemeColors();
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
              label="Work email"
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
              icon={<Lock size={16} color={colors.textMuted} />}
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

        {/* Placeholder — wire up once a password-reset flow exists. */}
        <Pressable className="self-end" hitSlop={8}>
          <Text tone="primary" variant="bodySmall" className="font-semibold">
            Forgot password?
          </Text>
        </Pressable>
      </View>

      {loginMutation.isError ? (
        <Text variant="bodySmall" tone="error">
          {getErrorMessage(loginMutation.error)}
        </Text>
      ) : null}

      <Button
        label="Sign in"
        onPress={onSubmit}
        loading={loginMutation.isPending}
      />
    </View>
  );
}
