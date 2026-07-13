import { router } from "expo-router";
import { Pressable, View } from "react-native";

import { ThemeToggle } from "@/components/ThemeToggle";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Text } from "@/components/ui/Text";
import { useAuth, useLogoutMutation } from "@/features/auth";

export default function ProfileScreen() {
  const { user } = useAuth();
  const logoutMutation = useLogoutMutation();

  return (
    <View className="flex-1 bg-background">
      <View className="w-full max-w-2xl flex-1 gap-6 self-center px-6 pt-4">
        {user?.first_name && <Text variant="h2">Hi, {user.first_name}</Text>}

        <Card>
          <Card.Header className="flex-row items-center justify-between">
            <Text variant="title">Account</Text>
            <Pressable
              onPress={() => router.push("/edit-profile")}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Edit profile"
            >
              <Text tone="primary" variant="bodySmall" className="font-semibold">
                Edit
              </Text>
            </Pressable>
          </Card.Header>
          <Card.Content>
            <Row label="Name" value={user?.full_name || "—"} />
            <Row label="Email" value={user?.email ?? "—"} />
          </Card.Content>
        </Card>

        <View className="gap-3">
          <ThemeToggle />
          <Button
            label="Log out"
            onPress={() => logoutMutation.mutate()}
            loading={logoutMutation.isPending}
          />
        </View>
      </View>
    </View>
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
