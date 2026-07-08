import { Calendar } from "lucide-react-native";
import { useColorScheme } from "nativewind";
import { useState } from "react";
import { Modal, Platform, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/hooks/useThemeColors";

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
  const { colorScheme } = useColorScheme();
  const insets = useSafeAreaInsets();
  const [show, setShow] = useState(false);
  // iOS renders the picker inline inside our modal, so it edits a draft that's
  // only committed on "Done" (Android's dialog commits on selection instead).
  const [draft, setDraft] = useState<Date | null>(null);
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

  const open = () => {
    setDraft(value ?? new Date());
    setShow(true);
  };

  return (
    <View className="gap-1.5">
      <Text variant="label" tone="muted">
        Expiration date
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Select expiration date"
        onPress={open}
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

      {Platform.OS === "ios" ? (
        // iOS: the native picker renders inline (display="default" would drop a
        // compact chip into the form that never visibly opens), so present it in
        // a bottom sheet modal with explicit Cancel/Done controls.
        <Modal
          visible={show}
          transparent
          animationType="slide"
          onRequestClose={() => setShow(false)}
        >
          <Pressable
            className="flex-1 justify-end"
            style={{ backgroundColor: "rgba(0,0,0,0.4)" }}
            onPress={() => setShow(false)}
          >
            <Pressable
              className="rounded-t-brand-card border-t border-border bg-card"
              style={{ paddingBottom: insets.bottom }}
              onPress={() => {}}
            >
              <View className="flex-row items-center justify-between border-b border-border px-4 py-3">
                <Pressable
                  onPress={() => setShow(false)}
                  hitSlop={8}
                  accessibilityRole="button"
                >
                  <Text tone="muted">Cancel</Text>
                </Pressable>
                <Text className="font-semibold">Expiration date</Text>
                <Pressable
                  onPress={() => {
                    onChange(draft ?? new Date());
                    setShow(false);
                  }}
                  hitSlop={8}
                  accessibilityRole="button"
                >
                  <Text
                    className="font-semibold"
                    style={{ color: colors.primary }}
                  >
                    Done
                  </Text>
                </Pressable>
              </View>
              <DateTimePicker
                value={draft ?? new Date()}
                mode="date"
                display="spinner"
                themeVariant={colorScheme === "dark" ? "dark" : "light"}
                textColor={colors.textMain}
                onChange={(_event, selectedDate) => {
                  if (selectedDate) setDraft(selectedDate);
                }}
              />
            </Pressable>
          </Pressable>
        </Modal>
      ) : show ? (
        // Android: the picker is itself a system dialog; it commits (or cancels)
        // on selection and dismisses itself.
        <DateTimePicker
          value={value ?? new Date()}
          mode="date"
          display="default"
          onChange={(event, selectedDate) => {
            setShow(false);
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
