import { Link, Stack } from "expo-router";
import { Archive } from "lucide-react-native";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/hooks/useThemeColors";

import { LoginForm } from "../components/LoginForm";
import { SocialAuthButtons } from "../components/SocialAuthButtons";

export default function LoginScreen() {
  const colors = useThemeColors();

  return (
    <SafeAreaView
      className="flex-1 bg-background"
      edges={["top", "bottom", "left", "right"]}
    >
      {/* No header on the login screen — the branding block below stands in for
          it. The navigator default is already headerShown: false; we set it
          explicitly here so this screen never flashes a header. */}
      <Stack.Screen options={{ headerShown: false }} />
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerClassName="flex-grow justify-center px-6 py-8"
          keyboardShouldPersistTaps="handled"
        >
          <View className="w-full max-w-md gap-8 self-center">
            {/* Branding: app mark + name + tagline. */}
            <View className="items-center gap-4">
              <View className="h-20 w-20 items-center justify-center rounded-3xl bg-primary">
                <Archive size={36} color={colors.primaryForeground} />
              </View>
              <View className="items-center gap-1">
                <Text variant="h2">RigCheck</Text>
                <Text tone="muted">EMS inventory, rig-ready</Text>
              </View>
            </View>

            <LoginForm />

            <SocialAuthButtons action="Sign in" />

            <View className="flex-row justify-center gap-1">
              <Text tone="muted">New to RigCheck?</Text>
              <Link href="/register" replace asChild>
                <Text tone="primary" className="font-semibold">
                  Create account
                </Text>
              </Link>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
