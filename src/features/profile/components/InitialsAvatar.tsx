import { View } from "react-native";

import { Text } from "@/components/ui/Text";

import { getInitials } from "../initials";

interface InitialsAvatarProps {
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
  /** Diameter in px. */
  size?: number;
}

/** Circular avatar showing a user's initials (see `getInitials`). */
export function InitialsAvatar({
  firstName,
  lastName,
  email,
  size = 56,
}: InitialsAvatarProps) {
  const initials = getInitials(firstName, lastName, email);

  return (
    <View
      className="items-center justify-center rounded-full bg-primary-muted"
      style={{ width: size, height: size }}
      accessible
      accessibilityLabel={`Avatar for ${initials}`}
    >
      {/* Size via inline fontSize, not a `text-*` class: the Text variant already
          sets a font size, and an appended size class doesn't reliably win. */}
      <Text
        variant="title"
        className="text-primary"
        style={{ fontSize: Math.round(size * 0.42), lineHeight: Math.round(size * 0.5) }}
      >
        {initials}
      </Text>
    </View>
  );
}
