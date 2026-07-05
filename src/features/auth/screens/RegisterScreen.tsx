import { Link, Stack } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Text } from "@/components/ui/Text";

import { RegisterForm } from "../components/RegisterForm";
import { SocialAuthButtons } from "../components/SocialAuthButtons";

export default function RegisterScreen() {
  // This screen shows a nav header, so KeyboardAvoidingView must offset by its
  // height — otherwise `padding` under-adjusts and the keyboard covers the
  // bottom fields. (LoginScreen has no header, so it needs no offset.)
  const headerHeight = useHeaderHeight();

  return (
    <SafeAreaView
      className="flex-1 bg-background"
      edges={["bottom", "left", "right"]}
    >
      {/* Keep the header for the back button, but drop the title text and the
          bottom hairline so the in-screen "Create account" heading reads as the
          title. Header background/tint are themed on the navigator in
          _layout.tsx before the push transition. */}
      <Stack.Screen
        options={{ headerShown: true, title: "", headerShadowVisible: false }}
      />
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={headerHeight}
      >
        <ScrollView
          contentContainerClassName="flex-grow px-6 py-8"
          keyboardShouldPersistTaps="handled"
        >
          <View className="w-full max-w-md gap-6 self-center">
            <View className="gap-2">
              <Text variant="h2">Create account</Text>
              <Text tone="muted">Sign up to get started with RigCheck.</Text>
            </View>

            <RegisterForm />

            <SocialAuthButtons action="Sign up" />

            <View className="flex-row justify-center gap-1">
              <Text tone="muted">Already have an account?</Text>
              <Link href="/login" replace asChild>
                <Text tone="primary" className="font-semibold">
                  Sign in
                </Text>
              </Link>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
