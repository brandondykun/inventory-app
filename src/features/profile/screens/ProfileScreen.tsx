import { CircleQuestionMark, Lock, LogOut, Mail } from "lucide-react-native";
import { ScrollView, View } from "react-native";

import { ThemeToggle } from "@/components/ThemeToggle";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useAuth, useLogoutMutation } from "@/features/auth";
import { useThemeColors } from "@/hooks/useThemeColors";

import { ProfileCard } from "../components/ProfileCard";
import { SettingsGroup, SettingsRow } from "../components/SettingsGroup";

export default function ProfileScreen() {
  const { user } = useAuth();
  const logoutMutation = useLogoutMutation();
  const colors = useThemeColors();

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerClassName="grow px-6 py-4"
    >
      <View className="w-full max-w-2xl gap-6 self-center">
        <ProfileCard user={user} />

        {/* Preferences */}
        <View className="gap-2">
          <Text variant="overline" tone="muted">
            Preferences
          </Text>
          <View className="gap-3 rounded-brand-card border border-border bg-card p-4">
            <Text variant="label">Theme</Text>
            <ThemeToggle />
          </View>
        </View>

        {/* Account — placeholders, wired up later */}
        <View className="gap-2">
          <Text variant="overline" tone="muted">
            Account
          </Text>
          <SettingsGroup>
            <SettingsRow
              icon={<Lock size={20} color={colors.primary} />}
              label="Change password"
              showChevron
            />
            <SettingsRow
              icon={<Mail size={20} color={colors.primary} />}
              label="Change email"
              showChevron
            />
            <SettingsRow
              icon={<CircleQuestionMark size={20} color={colors.primary} />}
              label="Help & support"
              showChevron
            />
          </SettingsGroup>
        </View>

        <Button
          variant="danger"
          label="Sign out"
          icon={<LogOut size={20} color={colors.error} />}
          onPress={() => logoutMutation.mutate()}
          loading={logoutMutation.isPending}
        />
      </View>
    </ScrollView>
  );
}
