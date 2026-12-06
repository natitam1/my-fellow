import { PRIMARY } from "@/constants/colors";
import { useTheme } from "@/context/ThemeContext";
import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import {
  Animated,
  Platform,
  Pressable,
  StyleProp,
  StyleSheet,
  TextInput,
  type TextInputInstance,
  TextStyle,
  ViewStyle,
} from "react-native";

export interface OtpInputProps {
  value: string;
  onChange?: (val: string) => void;
  onChangeText?: (val: string) => void;
  length?: number;
  disabled?: boolean;
  error?: boolean | string;
  autoFocus?: boolean;
  onComplete?: (code: string) => void;
  placeholder?: string;
  style?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
}

export const OtpInput = forwardRef<TextInputInstance, OtpInputProps>(
  (
    {
      value = "",
      onChange,
      onChangeText,
      length = 6,
      disabled = false,
      error = false,
      autoFocus = true,
      onComplete,
      placeholder = "Code",
      style,
      inputStyle,
    },
    ref,
  ) => {
    const internalInputRef = useRef<TextInputInstance | null>(null);
    const [isFocused, setIsFocused] = useState(false);
    const shakeAnim = useRef(new Animated.Value(0)).current;
    const { theme } = useTheme();
    const isDark = theme === "dark";

    useImperativeHandle(ref, () => internalInputRef.current as TextInputInstance);

    const hasError = Boolean(error);

    useEffect(() => {
      if (hasError) {
        shakeAnim.setValue(0);
        Animated.sequence([
          Animated.timing(shakeAnim, {
            toValue: 6,
            duration: 40,
            useNativeDriver: true,
          }),
          Animated.timing(shakeAnim, {
            toValue: -6,
            duration: 40,
            useNativeDriver: true,
          }),
          Animated.timing(shakeAnim, {
            toValue: 4,
            duration: 40,
            useNativeDriver: true,
          }),
          Animated.timing(shakeAnim, {
            toValue: -4,
            duration: 40,
            useNativeDriver: true,
          }),
          Animated.timing(shakeAnim, {
            toValue: 0,
            duration: 40,
            useNativeDriver: true,
          }),
        ]).start();
      }
    }, [hasError, shakeAnim]);

    useEffect(() => {
      if (autoFocus && !disabled) {
        const timer = setTimeout(() => {
          internalInputRef.current?.focus();
        }, 120);
        return () => clearTimeout(timer);
      }
    }, [autoFocus, disabled]);

    const handleChangeText = (text: string) => {
      const digitsOnly = text.replace(/\D/g, "").slice(0, length);
      onChangeText?.(digitsOnly);
      onChange?.(digitsOnly);

      if (digitsOnly.length === length) {
        onComplete?.(digitsOnly);
      }
    };

    const handleContainerPress = () => {
      if (!disabled) {
        internalInputRef.current?.focus();
      }
    };

    const surfaceCard = isDark ? "#121212" : "#FFFFFF";
    const borderColor = isDark ? "#222222" : "#E2E8F0";
    const textPrimary = isDark ? "#FFFFFF" : "#0F172A";
    const textTertiary = isDark ? "#71717A" : "#94A3B8";

    return (
      <Animated.View
        style={[
          styles.container,
          { transform: [{ translateX: shakeAnim }] },
          style,
        ]}
      >
        <Pressable
          onPress={handleContainerPress}
          accessible={false}
          style={[
            styles.inputWrapper,
            { backgroundColor: surfaceCard, borderColor },
            isFocused && [
              styles.inputWrapperFocused,
              { backgroundColor: surfaceCard, borderColor: PRIMARY },
            ],
            hasError && [
              styles.inputWrapperError,
              isDark && { backgroundColor: "rgba(239, 68, 68, 0.1)" },
            ],
            disabled && [
              styles.inputWrapperDisabled,
              isDark && { backgroundColor: "#171717" },
            ],
          ]}
        >
          <TextInput
            ref={internalInputRef}
            value={value}
            onChangeText={handleChangeText}
            placeholder={placeholder}
            placeholderTextColor={textTertiary}
            keyboardType="number-pad"
            inputMode="numeric"
            textContentType="oneTimeCode"
            autoComplete="one-time-code"
            maxLength={length}
            editable={!disabled}
            selectTextOnFocus
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            selectionColor={PRIMARY}
            cursorColor={PRIMARY}
            style={[
              styles.input,
              { color: textPrimary },
              value.length > 0
                ? [styles.inputWithDigits, { color: textPrimary }]
                : [styles.inputEmpty, { color: textTertiary }],
              hasError && styles.inputError,
              disabled && styles.inputDisabled,
              inputStyle,
            ]}
          />
        </Pressable>
      </Animated.View>
    );
  },
);

OtpInput.displayName = "OtpInput";

export default OtpInput;

const styles = StyleSheet.create({
  container: {
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    marginVertical: 14,
  },
  inputWrapper: {
    width: "100%",
    minHeight: 56,
    height: 56,
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: "#E2E8F0",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 16,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.04,
        shadowRadius: 2,
      },
      android: {
        elevation: 0,
      },
    }),
  },
  inputWrapperFocused: {
    borderColor: PRIMARY,
    borderWidth: 2,
    backgroundColor: "#FFFFFF",
  },
  inputWrapperError: {
    borderColor: "#EF4444",
    borderWidth: 2,
    backgroundColor: "#FEF2F2",
  },
  inputWrapperDisabled: {
    opacity: 0.6,
    backgroundColor: "#F1F5F9",
  },
  input: {
    width: "100%",
    height: "100%",
    textAlign: "center",
    color: "#0F172A",
    paddingVertical: 0,
    margin: 0,
    includeFontPadding: false,
  },
  inputEmpty: {
    fontSize: 18,
    fontWeight: "500",
    letterSpacing: 0,
    color: "#94A3B8",
  },
  inputWithDigits: {
    fontSize: 24,
    fontWeight: "700",
    letterSpacing: 8,
    color: "#0F172A",
  },
  inputError: {
    color: "#EF4444",
  },
  inputDisabled: {
    color: "#94A3B8",
  },
});
