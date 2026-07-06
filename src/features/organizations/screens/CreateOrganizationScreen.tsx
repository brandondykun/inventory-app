// src/features/organizations/screens/CreateOrganizationScreen.tsx
import { zodResolver } from "@hookform/resolvers/zod";
import { Stack } from "expo-router";
import { Building2, Lightbulb } from "lucide-react-native";
import { useRef } from "react";
import { Controller, useForm } from "react-hook-form";
import { Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { TextInput } from "@/components/ui/TextInput";
import { useLogoutMutation } from "@/features/auth";
import { useThemeColors } from "@/hooks/useThemeColors";
import { getErrorMessage } from "@/lib/api-error";

import { useCreateOrganizationMutation } from "../mutations";
import {
  createOrganizationSchema,
  type CreateOrganizationInput,
} from "../schemas";

/** Suggested names shown as tap-to-fill chips (matches the mockup). */
const NAME_SUGGESTIONS = ["Home Inventory", "Personal", "Acme Co."] as const;

/**
 * Post-login onboarding gate: prompts a user with no organization to create
 * one. On success the root gate refetches and routes into the app.
 */
export default function CreateOrganizationScreen() {
  const colors = useThemeColors();
  const createMutation = useCreateOrganizationMutation();
  const logoutMutation = useLogoutMutation();
  const scrollRef = useRef<ScrollView>(null);

  // The Description is the last field, so scrolling to the end reveals it. Defer
  // past the keyboard's show animation so the ScrollView's keyboard inset is
  // applied first (works whether the keyboard is opening or already up).
  const revealDescription = () => {
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 0);
  };

  const { control, handleSubmit, setValue, formState } =
    useForm<CreateOrganizationInput>({
      resolver: zodResolver(createOrganizationSchema),
      defaultValues: { name: "", description: "" },
      // Keep the submit button's enabled state in sync as the user types.
      mode: "onChange",
    });

  const onSubmit = handleSubmit((values) => {
    const description = values.description?.trim();
    createMutation.mutate({
      name: values.name.trim(),
      // Omit an empty description rather than sending "".
      ...(description ? { description } : {}),
    });
  });

  return (
    <SafeAreaView
      className="flex-1 bg-background"
      edges={["top", "bottom", "left", "right"]}
    >
      <Stack.Screen options={{ headerShown: false }} />
      {/* Keyboard handling:
          - `automaticallyAdjustKeyboardInsets` (not KeyboardAvoidingView) is
            what actually shifts content on this app: it insets the ScrollView
            by the keyboard height and scrolls the focused field into view.
          - The field content is intrinsically sized (no flex-1 fill) so there
            is real scrollable range for a focused field — e.g. the multiline
            Description — to clear the keyboard.
          - The action footer is OUTSIDE the ScrollView, so it stays pinned near
            the bottom and the keyboard simply covers it while typing rather
            than sliding over the input. */}
      <ScrollView
        ref={scrollRef}
        className="flex-1"
        contentContainerClassName="flex-grow px-6 pb-4 pt-8"
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        <View className="w-full max-w-md gap-8 self-center">
          {/* Hero mark + heading */}
          <View className="items-center gap-4">
            <View className="h-20 w-20 items-center justify-center rounded-3xl bg-primary">
              <Building2 size={36} color={colors.primaryForeground} />
            </View>
            <View className="items-center gap-2">
              <Text variant="h2" className="text-center">
                Create your organization
              </Text>
              <Text tone="muted" className="text-center">
                Every location and item you track lives inside an organization —
                it&apos;s your top-level workspace.
              </Text>
            </View>
          </View>

          {/* Tip card with tap-to-fill suggestion chips */}
          <View className="gap-3 rounded-brand-card border border-border bg-surface p-4">
            <View className="flex-row gap-2">
              <Lightbulb size={18} color={colors.accent} />
              <Text tone="muted" variant="bodySmall" className="flex-1">
                Make it your household, company, or business. Not sure? Try one
                of these:
              </Text>
            </View>
            <View className="flex-row flex-wrap gap-2">
              {NAME_SUGGESTIONS.map((suggestion) => (
                <Pressable
                  key={suggestion}
                  onPress={() =>
                    setValue("name", suggestion, {
                      shouldValidate: true,
                      shouldDirty: true,
                    })
                  }
                  className="rounded-brand-btn border border-border bg-card px-4 py-2 active:opacity-80"
                >
                  <Text
                    tone="primary"
                    variant="bodySmall"
                    className="font-semibold"
                  >
                    {suggestion}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          {/* Fields */}
          <View className="gap-4">
            <Controller
              control={control}
              name="name"
              render={({ field: { onChange, onBlur, value } }) => (
                <TextInput
                  label="Organization name"
                  icon={<Building2 size={16} color={colors.textMuted} />}
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={formState.errors.name?.message}
                  placeholder="e.g. Home Inventory, Personal, or Acme Co."
                  autoCapitalize="words"
                  returnKeyType="next"
                />
              )}
            />
            <Controller
              control={control}
              name="description"
              render={({ field: { onChange, onBlur, value } }) => (
                <View className="gap-1.5">
                  <View className="flex-row items-center justify-between">
                    <Text variant="label" tone="muted">
                      Description
                      <Text variant="label" tone="muted" className="opacity-60">
                        {" "}
                        (Optional)
                      </Text>
                    </Text>
                  </View>
                  <TextInput
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    onFocus={revealDescription}
                    error={formState.errors.description?.message}
                    placeholder="What does this organization keep track of?"
                    multiline
                    numberOfLines={4}
                  />
                </View>
              )}
            />
          </View>

          {createMutation.isError ? (
            <Text variant="bodySmall" tone="error">
              {getErrorMessage(createMutation.error)}
            </Text>
          ) : null}
        </View>
      </ScrollView>

      {/* Footer: outside the ScrollView so it stays pinned near the bottom and
          the keyboard covers it (rather than sliding over the fields). */}
      <View className="px-6 pb-2 pt-2">
        <View className="w-full max-w-md gap-4 self-center">
          <Button
            label="Create organization"
            onPress={onSubmit}
            loading={createMutation.isPending}
            disabled={!formState.isValid}
          />
          <Text tone="muted" variant="bodySmall" className="text-center">
            You&apos;ll be the owner. Add locations and invite people once your
            organization is set up.
          </Text>
          <Pressable
            className="self-center"
            hitSlop={8}
            onPress={() => logoutMutation.mutate()}
            disabled={logoutMutation.isPending}
          >
            <Text tone="muted" variant="bodySmall" className="font-semibold">
              Sign out
            </Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}
