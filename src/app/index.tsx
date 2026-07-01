import { Link } from "expo-router";
import { Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ThemeToggle } from "@/components/ThemeToggle";
import { Button } from "@/components/ui/Button";

export default function LandingScreen() {
  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="w-full max-w-md flex-1 justify-center gap-16 self-center px-6 py-10">
        <View className="gap-3">
          <Text className="text-4xl font-bold text-text">Welcome</Text>
          <Text className="text-lg text-text-muted">
            A starting point for your next app. Sign in to continue.
          </Text>
        </View>

        <View className="gap-3">
          <Link href="/login" asChild>
            <Button label="Log in" />
          </Link>
          <Link href="/register" asChild>
            <Button label="Create an account" variant="secondary" />
          </Link>
          <ThemeToggle />
        </View>
      </View>
    </SafeAreaView>
  );
}
