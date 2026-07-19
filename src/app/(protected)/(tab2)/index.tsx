import { View } from "react-native";

import { Text } from "@/components/ui/Text";

export default function OrganizationScreen() {
  return (
    <View className="flex-1 items-center justify-center gap-2 bg-background px-6">
      <Text variant="h3" className="text-center">
        Manage your organization
      </Text>
      <Text tone="muted" className="text-center">
        Invite teammates and manage who can access your organization&apos;s
        inventory. Coming soon.
      </Text>
    </View>
  );
}
