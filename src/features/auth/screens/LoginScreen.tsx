import { Link, Stack } from "expo-router";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Text } from "@/components/ui/Text";

import { LoginForm } from "../components/LoginForm";

export default function LoginScreen() {
  return (
    <SafeAreaView
      className="flex-1 bg-background"
      edges={["bottom", "left", "right"]}
    >
      {/* Header styling (background, tint, back button) is set on the navigator
          in _layout.tsx so it's themed before the push transition. Only the
          per-screen bits live here. */}
      <Stack.Screen options={{ headerShown: true, title: "Log in" }} />
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerClassName="flex-grow justify-center px-6 py-8"
          keyboardShouldPersistTaps="handled"
        >
          <View className="w-full max-w-md gap-6 self-center">
            <View className="gap-2">
              <Text variant="h2">Welcome back</Text>
              <Text tone="muted">Log in to your account.</Text>
            </View>

            <LoginForm />

            <View className="flex-row justify-center gap-1">
              <Text tone="muted">Don&apos;t have an account?</Text>
              <Link href="/register" replace asChild>
                <Text tone="primary" className="font-semibold">
                  Sign up
                </Text>
              </Link>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
