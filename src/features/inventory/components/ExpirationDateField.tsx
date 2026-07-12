import { Calendar } from "lucide-react-native";
import { useColorScheme } from "nativewind";
import { useRef, useState } from "react";
import { Platform, Pressable, View } from "react-native";

import { BottomSheet, type BottomSheetRef } from "@/components/ui/BottomSheet";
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
  const sheetRef = useRef<BottomSheetRef>(null);
  const [show, setShow] = useState(false);
  // iOS edits a draft inside the sheet that only commits on "Done" (Android's
  // dialog commits on selection instead).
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
    if (Platform.OS === "ios") sheetRef.current?.present();
    else setShow(true);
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
        // iOS: present the picker in the shared bottom sheet for visual
        // consistency with the item/unit pickers. The inline (calendar) display
        // is tap-based, so it doesn't fight the sheet's drag-to-dismiss gesture
        // the way the spinner wheel would, and it self-sizes.
        // Presented on top of the StockAdjustSheet, so stack it with "push"
        // rather than the default "switch" — switch minimizes (closes) the
        // parent sheet, and since this modal's portal is nested inside the
        // parent's content, that tears this one down too (both sheets vanish).
        <BottomSheet ref={sheetRef} stackBehavior="push">
          <View className="gap-2">
            <View className="flex-row items-center justify-between">
              <Pressable
                onPress={() => sheetRef.current?.dismiss()}
                hitSlop={8}
                accessibilityRole="button"
              >
                <Text tone="muted">Cancel</Text>
              </Pressable>
              <Text className="font-semibold">Expiration date</Text>
              <Pressable
                onPress={() => {
                  onChange(draft ?? new Date());
                  sheetRef.current?.dismiss();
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
            {/* The native inline calendar doesn't report an intrinsic height to
                Yoga, so gorhom's dynamic sizing would collapse the sheet to the
                header. Give it a fixed-height box to fill and be measured by. */}
            <View style={{ height: 360 }}>
              <DateTimePicker
                value={draft ?? new Date()}
                mode="date"
                display="inline"
                themeVariant={colorScheme === "dark" ? "dark" : "light"}
                accentColor={colors.primary}
                style={{ flex: 1 }}
                onChange={(_event, selectedDate) => {
                  if (selectedDate) setDraft(selectedDate);
                }}
              />
            </View>
          </View>
        </BottomSheet>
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
