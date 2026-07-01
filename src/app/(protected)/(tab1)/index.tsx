import { Mail } from "lucide-react-native";
import { useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ThemeToggle } from "@/components/ThemeToggle";
import { BottomSheet, type BottomSheetRef } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Checkbox } from "@/components/ui/Checkbox";
import { Switch } from "@/components/ui/Switch";
import { Text, type TextTone, type TextVariant } from "@/components/ui/Text";
import { TextInput } from "@/components/ui/TextInput";
import { useToast } from "@/components/ui/Toast";
import { useAuth, useLogoutMutation } from "@/features/auth";
import { useThemeColors } from "@/hooks/useThemeColors";

const TEXT_VARIANTS: TextVariant[] = [
  "h1",
  "h2",
  "h3",
  "h4",
  "title",
  "subtitle",
  "bodyLarge",
  "body",
  "bodySmall",
  "label",
  "caption",
  "overline",
];

const TEXT_TONES: TextTone[] = [
  "default",
  "muted",
  "primary",
  "success",
  "error",
  "warning",
];

export default function Tab1Screen() {
  const { user } = useAuth();
  const logoutMutation = useLogoutMutation();
  const toast = useToast();
  const colors = useThemeColors();
  const sheetRef = useRef<BottomSheetRef>(null);
  const [notifications, setNotifications] = useState(true);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("ada@example.com");
  const [password, setPassword] = useState("");

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <ScrollView contentContainerClassName="items-center px-6 py-8">
        <View className="w-full max-w-md gap-6">
          <View className="gap-1">
            <Text variant="overline" tone="primary">
              Signed in
            </Text>
            <Text variant="h2">
              Hi{user?.first_name ? `, ${user.first_name}` : ""} 👋
            </Text>
          </View>

          {/* Account card — shows the Card compound components. */}
          <Card>
            <Card.Header>
              <Text variant="title">Account</Text>
              <Text variant="bodySmall" tone="muted">
                Your session is restored on launch and tokens refresh
                automatically.
              </Text>
            </Card.Header>
            <Card.Content>
              <Row label="Email" value={user?.email ?? "—"} />
              <Row label="Name" value={user?.full_name || "—"} />
            </Card.Content>
            <Card.Footer>
              <View className="flex-1 gap-4">
                <View className="flex-row items-center justify-between">
                  <Text variant="label">Notifications</Text>
                  <Switch
                    value={notifications}
                    onValueChange={setNotifications}
                    haptics={true}
                  />
                </View>
                <Checkbox
                  value={acceptedTerms}
                  onValueChange={setAcceptedTerms}
                  label="I accept the terms of service"
                  haptics={true}
                />
              </View>
            </Card.Footer>
          </Card>

          {/* Button variants. */}
          <View className="gap-3">
            <Text variant="label" tone="muted">
              Buttons
            </Text>
            <Button label="Primary" variant="primary" />
            <Button label="Secondary" variant="secondary" />
            <Button label="Ghost" variant="ghost" />
            <Button label="Loading" variant="primary" loading />
            <Button label="Disabled" variant="primary" disabled />
          </View>

          {/* Text — every typographic variant. */}
          <View className="gap-3">
            <Text variant="label" tone="muted">
              Text — variants
            </Text>
            {TEXT_VARIANTS.map((variant) => (
              <View key={variant} className="gap-0.5">
                <Text variant="caption" tone="muted">
                  {variant}
                </Text>
                <Text variant={variant}>The quick brown fox</Text>
              </View>
            ))}
          </View>

          {/* Text — every semantic tone. */}
          <View className="gap-3">
            <Text variant="label" tone="muted">
              Text — tones
            </Text>
            {TEXT_TONES.map((tone) => (
              <Text key={tone} tone={tone}>
                {tone}
              </Text>
            ))}
            {/* `inverse` is meant for dark/colored surfaces, so show it on one. */}
            <View className="rounded-brand-card bg-primary p-3">
              <Text tone="inverse">inverse (on primary)</Text>
            </View>
          </View>

          {/* TextInput — label, value, password, error and bare states. */}
          <View className="gap-3">
            <Text variant="label" tone="muted">
              Text inputs
            </Text>
            <TextInput
              label="Label + placeholder"
              placeholder="Type something..."
              value={name}
              onChangeText={setName}
            />
            <TextInput
              label="With value"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
            />
            <TextInput
              label="With icon"
              placeholder="you@example.com"
              icon={<Mail size={18} color={colors.textMuted} />}
              autoCapitalize="none"
              keyboardType="email-address"
            />
            <TextInput
              label="Password"
              placeholder="••••••••"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />
            <TextInput
              label="Error state"
              placeholder="you@example.com"
              error="Please enter a valid email address."
            />
            <TextInput placeholder="No label, just a placeholder" />
          </View>

          {/* Component playground. */}
          <View className="gap-3">
            <Text variant="label" tone="muted">
              Toasts
            </Text>
            <Button
              label="Success toast"
              variant="secondary"
              onPress={() =>
                toast.show({
                  title: "Success",
                  message: "Your changes were saved.",
                  variant: "success",
                })
              }
            />
            <Button
              label="Info toast"
              variant="secondary"
              onPress={() =>
                toast.show({
                  title: "Heads up",
                  message: "A new version is available.",
                  variant: "info",
                })
              }
            />
            <Button
              label="Warning toast"
              variant="secondary"
              onPress={() =>
                toast.show({
                  title: "Careful",
                  message: "Your storage is almost full.",
                  variant: "warning",
                })
              }
            />
            <Button
              label="Error toast"
              variant="secondary"
              onPress={() =>
                toast.show({
                  title: "Something went wrong",
                  message: "Couldn't save your changes. Try again.",
                  variant: "error",
                })
              }
            />
            <Button
              label="Open bottom sheet"
              variant="secondary"
              onPress={() => sheetRef.current?.present()}
            />
          </View>

          <View className="gap-3">
            <ThemeToggle />
            <Button
              label="Log out"
              onPress={() => logoutMutation.mutate()}
              loading={logoutMutation.isPending}
            />
          </View>
        </View>
      </ScrollView>

      <BottomSheet ref={sheetRef}>
        <View className="gap-2">
          <Text variant="h3">Bottom sheet</Text>
          <Text tone="muted">
            A themed wrapper around @gorhom/bottom-sheet. It auto-sizes to its
            content and dims the background — tap outside or the button to
            close.
          </Text>
        </View>
        <View className="mt-6">
          <Button label="Got it" onPress={() => sheetRef.current?.dismiss()} />
        </View>
      </BottomSheet>
    </SafeAreaView>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row items-center justify-between">
      <Text variant="bodySmall" tone="muted">
        {label}
      </Text>
      <Text variant="bodySmall">{value}</Text>
    </View>
  );
}
