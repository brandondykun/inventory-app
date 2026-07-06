import { Eye, EyeOff } from "lucide-react-native";
import { useColorScheme } from "nativewind";
import { useState, type ReactNode } from "react";
import {
  Platform,
  Pressable,
  TextInput as RNTextInput,
  View,
  type TextInputProps as RNTextInputProps,
  type TextStyle,
} from "react-native";

import { useThemeColors } from "@/hooks/useThemeColors";
import { BrandTokens } from "@/theme/theme-tokens";

import { Text } from "./Text";

// On web the inner RNTextInput renders a real DOM <input>, which paints the
// browser's default focus outline. The wrapper View already shows the focus ring
// (border-primary), so we hide the input's own outline to keep it invisible.
// `outlineStyle` is a web-only style prop react-native-web understands but RN's
// types don't, hence the cast; it's omitted entirely on native.
const webHideOutline =
  Platform.OS === "web"
    ? ({ outlineStyle: "none" } as unknown as TextStyle)
    : undefined;

export interface TextInputProps extends RNTextInputProps {
  label?: string;
  error?: string;
  /** Optional element rendered inside the input, to the left of the text. */
  icon?: ReactNode;
}

export function TextInput({
  label,
  error,
  icon,
  secureTextEntry,
  ...props
}: TextInputProps) {
  const { colorScheme } = useColorScheme();
  const colors = useThemeColors();
  const [isFocused, setIsFocused] = useState(false);
  // When the field is a password (`secureTextEntry`), let the user reveal the
  // plain text via the trailing eye toggle. Hidden while obscured.
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const isPassword = Boolean(secureTextEntry);
  // Multiline fields (e.g. a description textarea) can't live in the fixed-height
  // single-line row; grow the container and top-align instead.
  const isMultiline = Boolean(props.multiline);
  // Imperative prop (not a className), so read the muted token directly.
  const placeholderColor =
    colorScheme === "dark"
      ? BrandTokens.dark.textMuted
      : BrandTokens.light.textMuted;

  // Error always wins; otherwise a focused field shows the primary color so the
  // active input is obvious. Border width stays constant (no layout shift), and
  // the colored ring is cross-platform safe (border + shadow via classes).
  const stateClass = error
    ? "border-error"
    : isFocused
      ? "border-primary"
      : "border-border";

  return (
    <View className="gap-1.5">
      {label ? (
        <Text variant="label" tone="muted">
          {label}
        </Text>
      ) : null}
      {/* Row container holds the border/background so the optional icon sits
          inside the field, left of the text. */}
      <View
        className={`flex-row rounded-brand-input border bg-surface px-4 ${
          isMultiline ? "min-h-[112px] items-start py-3" : "h-12 items-center"
        } ${stateClass}`}
      >
        {icon ? (
          <View className={`mr-2 shrink-0${isMultiline ? " mt-0.5" : ""}`}>
            {icon}
          </View>
        ) : null}
        <RNTextInput
          className="flex-1 text-text"
          placeholderTextColor={`${placeholderColor}B3`}
          {...props}
          // A revealed password field must turn off `secureTextEntry`; when the
          // field isn't a password this is just `false`.
          secureTextEntry={isPassword && !isPasswordVisible}
          onFocus={(e) => {
            setIsFocused(true);
            props.onFocus?.(e);
          }}
          onBlur={(e) => {
            setIsFocused(false);
            props.onBlur?.(e);
          }}
          // `text-base` also sets lineHeight: 24, which makes single-line text
          // jump down on the first keystroke. Set the font size on its own (no
          // lineHeight) so the text stays vertically centered. Caller `style`
          // still wins via the array merge.
          style={[
            { fontSize: 16 },
            isMultiline ? { textAlignVertical: "top" } : null,
            webHideOutline,
            props.style,
          ]}
        />
        {isPassword ? (
          <Pressable
            // Keep focus on the input when toggling on web instead of letting
            // the button steal it.
            onPress={() => setIsPasswordVisible((v) => !v)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={
              isPasswordVisible ? "Hide password" : "Show password"
            }
            className="ml-2 shrink-0 rounded-full p-1 opacity-70 hover:opacity-100 active:opacity-100"
          >
            {isPasswordVisible ? (
              <EyeOff size={20} color={colors.textMuted} />
            ) : (
              <Eye size={20} color={colors.textMuted} />
            )}
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Text variant="bodySmall" tone="error">
          {error}
        </Text>
      ) : null}
    </View>
  );
}
