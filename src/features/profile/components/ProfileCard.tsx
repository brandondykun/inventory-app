import { router } from "expo-router";
import { Pressable, View } from "react-native";

import { EditIcon } from "@/components/icons";
import { Text } from "@/components/ui/Text";
import type { User } from "@/features/auth";
import { useThemeColors } from "@/hooks/useThemeColors";

import { InitialsAvatar } from "./InitialsAvatar";

/**
 * Top-of-profile identity card: initials avatar, name, email, and an edit
 * (pencil) action that opens the Edit Profile screen. Role/credentials will be
 * added here later.
 */
export function ProfileCard({ user }: { user: User | null }) {
  const colors = useThemeColors();

  return (
    <View className="flex-row items-center gap-4 rounded-brand-card border border-border bg-card p-4">
      <InitialsAvatar
        firstName={user?.first_name}
        lastName={user?.last_name}
        email={user?.email}
      />

      <View className="flex-1">
        <Text variant="title">{user?.full_name || "—"}</Text>
        {user?.email ? (
          <Text variant="bodySmall" tone="muted">
            {user.email}
          </Text>
        ) : null}
      </View>

      <Pressable
        onPress={() => router.push("/edit-profile")}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="Edit profile"
        className="hover:opacity-70 active:opacity-60"
      >
        <EditIcon size={20} color={colors.textMuted} />
      </Pressable>
    </View>
  );
}
