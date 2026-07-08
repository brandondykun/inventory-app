import { Calendar } from "lucide-react-native";
import { Platform, Pressable, View } from "react-native";

import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/hooks/useThemeColors";
import { useState } from "react";

import { toIsoDateString } from "../adjustment-payload";

export interface ExpirationDateFieldProps {
  value: Date | null;
  onChange: (date: Date) => void;
  error?: string;
}

/**
 * Expiration-date input. Uses the native community date picker on iOS/Android.
 * On web the native module isn't wired up yet, so this renders a disabled
 * placeholder rather than crashing the build — full web support is a later task.
 */
export function ExpirationDateField({
  value,
  onChange,
  error,
}: ExpirationDateFieldProps) {
  const colors = useThemeColors();
  const [show, setShow] = useState(false);
  const stateClass = error ? "border-error" : "border-border";

  // Web guard: never import/render the native-only picker on web.
  if (Platform.OS === "web") {
    return (
      <View className="gap-1.5">
        <Text variant="label" tone="muted">
          Expiration date
        </Text>
        <View className="h-12 flex-row items-center rounded-brand-input border border-border bg-surface px-4 opacity-60">
          <Calendar size={18} color={colors.textMuted} />
          <Text tone="muted" className="ml-2 flex-1">
            Date entry is available in the mobile app
          </Text>
        </View>
        <Text variant="bodySmall" tone="muted">
          Add expiration-tracked stock from iOS or Android for now.
        </Text>
      </View>
    );
  }

  // Require lazily so web never resolves the native module.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const DateTimePicker = require("@react-native-community/datetimepicker")
    .default as typeof import("@react-native-community/datetimepicker").default;

  return (
    <View className="gap-1.5">
      <Text variant="label" tone="muted">
        Expiration date
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Select expiration date"
        onPress={() => setShow(true)}
        className={`h-12 flex-row items-center rounded-brand-input border bg-surface px-4 active:opacity-80 ${stateClass}`}
      >
        <Calendar size={18} color={colors.textMuted} />
        {value ? (
          <Text className="ml-2 flex-1">{toIsoDateString(value)}</Text>
        ) : (
          <Text tone="muted" className="ml-2 flex-1">
            Select expiration date
          </Text>
        )}
      </Pressable>

      {show ? (
        <DateTimePicker
          value={value ?? new Date()}
          mode="date"
          display="default"
          onChange={(event, selectedDate) => {
            // Android fires once and dismisses itself; iOS stays open.
            if (Platform.OS !== "ios") setShow(false);
            if (event.type === "set" && selectedDate) onChange(selectedDate);
          }}
        />
      ) : null}

      {error ? (
        <Text variant="bodySmall" tone="error">
          {error}
        </Text>
      ) : null}
    </View>
  );
}
