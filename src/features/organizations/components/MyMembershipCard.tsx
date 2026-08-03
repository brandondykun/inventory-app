import { ChevronRight } from "lucide-react-native";
import { Pressable, View } from "react-native";

import { TitleIcon } from "@/components/icons";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Text } from "@/components/ui/Text";
import { useAuth } from "@/features/auth";
import { InitialsAvatar } from "@/features/profile/components/InitialsAvatar";
import { useThemeColors } from "@/hooks/useThemeColors";

import { useActiveOrganization } from "../hooks";
import { useMyMembershipQuery } from "../queries";

interface MyMembershipCardProps {
  onPress: () => void;
}

/**
 * Who you are *in this organization*: the profile identity (initials, name,
 * email) plus the titles you hold here. Taps through to the self-assign screen.
 *
 * Identity comes from the auth user, which is already in memory, so the card
 * paints immediately and only the title pills wait on the members query. Like
 * `AlertsSummaryCard`, it owns its loading/error states inline so a slow or
 * failing members request never blocks the dashboard.
 */
export function MyMembershipCard({ onPress }: MyMembershipCardProps) {
  const colors = useThemeColors();
  const { user } = useAuth();
  const { orgId } = useActiveOrganization();
  const { membership, isPending, isError } = useMyMembershipQuery(orgId);
  const titles = membership?.titles ?? [];

  function renderTitles() {
    if (isPending) return null;
    if (isError) {
      return (
        <Text variant="bodySmall" tone="muted">
          Couldn’t load your titles.
        </Text>
      );
    }
    if (titles.length === 0) {
      return (
        <Text variant="bodySmall" tone="muted">
          No titles yet — tap to add.
        </Text>
      );
    }
    return (
      <View className="flex-row flex-wrap gap-2">
        {titles.map((title) => (
          <StatusBadge
            key={title.id}
            tone="muted"
            icon={TitleIcon}
            label={title.name}
          />
        ))}
      </View>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Manage my titles"
      className="gap-3 rounded-brand-card border border-border bg-card p-4 active:opacity-70"
    >
      <View className="flex-row items-center gap-4">
        <InitialsAvatar
          firstName={user?.first_name}
          lastName={user?.last_name}
          email={user?.email}
          size={48}
        />
        <View className="flex-1">
          <Text variant="title">{user?.full_name || "—"}</Text>
          {user?.email ? (
            <Text variant="bodySmall" tone="muted">
              {user.email}
            </Text>
          ) : null}
        </View>
        <ChevronRight size={18} color={colors.primary} />
      </View>
      {renderTitles()}
    </Pressable>
  );
}
