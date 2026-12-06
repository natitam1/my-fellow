import { OtpInput } from "@/components/OtpInput";
import { NativeBackButton } from "@/components/ui/NativeBackButton";
import { PRIMARY } from "@/constants/colors";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { MaterialIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
  type ViewInstance,
} from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";

export default function OtpVerifyScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ phone?: string; phoneNumber?: string }>();
  const phone = params.phone || params.phoneNumber || "";

  const { sendPhoneAuthOtp, verifyPhoneAuthOtp } = useAuth();
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const colors = {
    primary: PRIMARY,
    background: isDark ? "#000000" : "#FFFFFF",
    surfaceElevated: isDark ? "#171717" : "#F3F4F6",
    border: isDark ? "#222222" : "#E2E8F0",
    textPrimary: isDark ? "#FFFFFF" : "#111827",
    textSecondary: isDark ? "#A1A1AA" : "#6B7280",
  };

  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(60);

  const submittingRef = useRef(false);
  const keyboardAvoidRef = useRef<ViewInstance | null>(null);
  const reducedMotion = useReducedMotion();
  const restingFooterPadding = Math.max(insets.bottom, 24);
  const footerPaddingBottom = useSharedValue(restingFooterPadding);

  useEffect(() => {
    const showEvent =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const easeOut = Easing.bezier(0.22, 1, 0.36, 1);

    const animatePadding = (target: number, duration: number) => {
      if (reducedMotion) {
        footerPaddingBottom.value = target;
      } else {
        footerPaddingBottom.value = withTiming(target, {
          duration,
          easing: easeOut,
        });
      }
    };

    const showSub = Keyboard.addListener(showEvent, (e) => {
      if (Platform.OS === "ios") {
        animatePadding(16, Math.max(e?.duration || 260, 240));
        return;
      }

      const screenY = e?.endCoordinates?.screenY;
      const kbHeight = e?.endCoordinates?.height || 0;
      const windowHeight = Dimensions.get("window").height;
      const keyboardTopY =
        typeof screenY === "number" && screenY > 0
          ? screenY
          : windowHeight - kbHeight;

      if (keyboardAvoidRef.current?.measureInWindow) {
        keyboardAvoidRef.current.measureInWindow((_x, y, _w, h) => {
          const containerBottomY = y + h;
          const overlap = Math.max(0, containerBottomY - keyboardTopY);
          animatePadding(overlap + 16, 260);
        });
      } else {
        animatePadding(16, 260);
      }
    });

    const hideSub = Keyboard.addListener(hideEvent, (e) => {
      const duration =
        Platform.OS === "ios" ? Math.max(e?.duration || 250, 220) : 260;
      animatePadding(restingFooterPadding, duration);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [footerPaddingBottom, reducedMotion, restingFooterPadding]);

  const footerAnimatedStyle = useAnimatedStyle(() => ({
    paddingBottom: footerPaddingBottom.value,
  }));

  useEffect(() => {
    if (!phone) {
      router.replace("/(auth)/sign-in");
    }
  }, [phone, router]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    if (cooldown > 0) {
      timer = setTimeout(() => setCooldown((prev) => prev - 1), 1000);
    }
    return () => clearTimeout(timer);
  }, [cooldown]);

  const formatDisplayPhone = (raw: string) => {
    const digits = raw.replace(/\D/g, "");
    let local = digits;
    if (local.startsWith("251")) local = local.slice(3);
    if (local.startsWith("0")) local = local.slice(1);
    if (!local) return "+251";
    return `+251 ${local.slice(0, 2)} ${local.slice(2, 5)} ${local.slice(5, 9)}`.trim();
  };

  const handleVerify = async (overrideCode?: string) => {
    const finalCode = (overrideCode ?? code).trim();
    if (finalCode.length !== 6 || submittingRef.current || loading) return;

    submittingRef.current = true;
    setCodeError("");
    setLoading(true);
    Keyboard.dismiss();

    try {
      const res = await verifyPhoneAuthOtp(phone, finalCode);
      if (res.success) {
        void Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Success,
        ).catch(() => {});
        Toast.show({
          type: "success",
          text1: res.isNewUser
            ? "Welcome to 4 Kilo Fellowship!"
            : "Welcome back!",
        });
        if (res.isNewUser || !res.user?.fullName) {
          router.replace("/(auth)/personalization");
        } else {
          router.replace("/(tabs)");
        }
      } else {
        void Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Error,
        ).catch(() => {});
        setCodeError(res.message || "Invalid or expired verification code.");
      }
    } catch (err: any) {
      void Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Error,
      ).catch(() => {});
      setCodeError(err?.message || "Verification failed. Please try again.");
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || resending) return;
    setResending(true);
    setCodeError("");

    try {
      const res = await sendPhoneAuthOtp(phone);
      if (res.success) {
        void Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Success,
        ).catch(() => {});
        setCooldown(60);
        Toast.show({
          type: "success",
          text1: "Verification code resent via SMS!",
        });
      } else {
        Toast.show({
          type: "error",
          text1: res.message || "Could not resend verification code.",
        });
      }
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: err?.message || "Could not resend verification code.",
      });
    } finally {
      setResending(false);
    }
  };

  const handleEditPhone = () => {
    Keyboard.dismiss();
    router.back();
  };

  return (
    <SafeAreaView
      edges={["top"]}
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} />

      {/* Top Header Bar */}
      <View style={styles.headerBar}>
        <NativeBackButton
          onPress={handleEditPhone}
          accessibilityLabel="Back to Phone Number"
        />
      </View>

      {/* iOS uses native KeyboardAvoidingView (keyboardWillShow); Android uses smooth Reanimated overlap glide */}
      <KeyboardAvoidingView
        ref={keyboardAvoidRef as any}
        enabled={Platform.OS === "ios"}
        behavior="padding"
        keyboardVerticalOffset={0}
        style={styles.keyboardAvoid}
      >
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          <Pressable
            onPress={Keyboard.dismiss}
            accessible={false}
            style={styles.contentCard}
          >
            {/* Icon badge */}
            <View
              style={[
                styles.iconBadge,
                {
                  backgroundColor: isDark
                    ? "rgba(255, 103, 25, 0.15)"
                    : "#FFF7ED",
                  borderColor: isDark ? colors.border : "#FED7AA",
                },
              ]}
            >
              <MaterialIcons name="sms" size={32} color={colors.primary} />
            </View>

            {/* Title & Subtitle */}
            <Text style={[styles.title, { color: colors.textPrimary }]}>
              Enter verification code
            </Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              We sent a 6-digit verification code to
            </Text>

            {/* Phone display with distinct Edit pill button */}
            <View style={styles.phoneRow}>
              <Text style={[styles.phoneText, { color: colors.textPrimary }]}>
                {formatDisplayPhone(phone)}
              </Text>
              <Pressable
                onPress={handleEditPhone}
                hitSlop={8}
                style={({ pressed }) => [
                  styles.editBadge,
                  {
                    backgroundColor: isDark
                      ? "rgba(255, 103, 25, 0.14)"
                      : "#FFF7ED",
                    borderColor: isDark
                      ? "rgba(255, 103, 25, 0.35)"
                      : "#FED7AA",
                  },
                  pressed && { opacity: 0.7 },
                ]}
              >
                <Text style={[styles.editText, { color: colors.primary }]}>
                  Edit
                </Text>
              </Pressable>
            </View>

            {/* OTP Input Field */}
            <View style={styles.otpWrapper}>
              <OtpInput
                value={code}
                length={6}
                autoFocus={true}
                disabled={loading}
                onChangeText={(val) => {
                  setCode(val);
                  if (codeError) setCodeError("");
                  if (val.length === 6) {
                    void handleVerify(val);
                  }
                }}
                onComplete={(completedCode) => {
                  void handleVerify(completedCode);
                }}
                error={Boolean(codeError)}
              />

              {loading && (
                <View style={styles.verifyingRow}>
                  <ActivityIndicator size="small" color={colors.primary} />
                  <Text
                    style={[
                      styles.verifyingText,
                      { color: colors.textSecondary },
                    ]}
                  >
                    Verifying code...
                  </Text>
                </View>
              )}

              {Boolean(codeError) && !loading && (
                <View style={styles.errorRow}>
                  <MaterialIcons
                    name="error-outline"
                    size={15}
                    color="#EF4444"
                  />
                  <Text style={styles.errorText}>{codeError}</Text>
                </View>
              )}
            </View>
          </Pressable>
        </ScrollView>

        {/* Docked Resend Footer — smoothly glides above keyboard */}
        <Animated.View
          style={[
            styles.dockedFooter,
            { backgroundColor: colors.background },
            footerAnimatedStyle,
          ]}
        >
          <View style={styles.dockedFooterInner}>
            <View style={styles.resendSection}>
              {cooldown > 0 ? (
                <Text
                  style={[styles.cooldownText, { color: colors.textSecondary }]}
                >
                  Resend code in{" "}
                  <Text
                    style={[
                      styles.cooldownNumber,
                      { color: colors.textSecondary },
                    ]}
                  >
                    {cooldown}s
                  </Text>
                </Text>
              ) : (
                <Pressable
                  onPress={handleResend}
                  disabled={resending}
                  hitSlop={10}
                  style={styles.resendButton}
                >
                  {resending ? (
                    <ActivityIndicator size="small" color={colors.primary} />
                  ) : (
                    <Text
                      style={[styles.resendText, { color: colors.primary }]}
                    >
                      Resend code
                    </Text>
                  )}
                </Pressable>
              )}
            </View>
          </View>
        </Animated.View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  headerBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 8,
    minHeight: 48,
  },
  keyboardAvoid: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 16,
    justifyContent: "flex-start",
  },
  dockedFooter: {
    paddingHorizontal: 24,
    paddingTop: 12,
  },
  dockedFooterInner: {
    width: "100%",
    maxWidth: 420,
    alignSelf: "center",
  },
  contentCard: {
    width: "100%",
    maxWidth: 420,
    alignSelf: "center",
    alignItems: "center",
  },
  iconBadge: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: "#FFF7ED",
    borderWidth: 1.5,
    borderColor: "#FED7AA",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  title: {
    fontSize: 22,
    fontWeight: "800",
    color: "#111827",
    textAlign: "center",
    letterSpacing: -0.4,
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
    lineHeight: 20,
  },
  phoneRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    marginTop: 8,
    marginBottom: 20,
  },
  phoneText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
    letterSpacing: 0.2,
  },
  editBadge: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  editText: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "700",
    color: PRIMARY,
    includeFontPadding: false,
  },
  verifyingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 10,
  },
  verifyingText: {
    fontSize: 13,
    fontWeight: "600",
  },
  otpWrapper: {
    width: "100%",
    alignItems: "center",
    marginBottom: 20,
  },
  errorRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 10,
    paddingHorizontal: 4,
  },
  errorText: {
    fontSize: 13,
    color: "#EF4444",
    fontWeight: "500",
    marginLeft: 5,
  },
  buttonWrapper: {
    width: "100%",
    marginBottom: 16,
  },
  authBtnBase: {
    width: "100%",
    minHeight: 52,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 22,
    overflow: "hidden",
  },
  authBtnRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  authBtnPrimary: {
    backgroundColor: PRIMARY,
  },
  authBtnDisabled: {
    backgroundColor: "#ECECF1",
  },
  authBtnLoading: {
    opacity: 0.85,
  },
  authBtnIosPressed: {
    opacity: 0.85,
  },
  authBtnPrimaryText: {
    fontSize: Platform.OS === "ios" ? 17 : 16,
    fontWeight: Platform.OS === "ios" ? "600" : "700",
    color: "#FFFFFF",
    letterSpacing: Platform.OS === "ios" ? -0.2 : 0.2,
  },
  authBtnDisabledText: {
    fontSize: Platform.OS === "ios" ? 17 : 16,
    fontWeight: Platform.OS === "ios" ? "600" : "700",
    color: "#8E8EA0",
    letterSpacing: Platform.OS === "ios" ? -0.2 : 0.2,
  },
  authBtnSpinner: {
    marginRight: 8,
  },
  resendSection: {
    alignItems: "center",
    paddingVertical: 8,
    width: "100%",
  },
  cooldownText: {
    fontSize: 14,
    fontWeight: "500",
    color: "#6B7280",
    textAlign: "center",
  },
  cooldownNumber: {
    fontWeight: "700",
    color: "#6B7280",
  },
  resendButton: {
    paddingVertical: 6,
    paddingHorizontal: 16,
  },
  resendText: {
    fontSize: 14,
    fontWeight: "700",
    color: PRIMARY,
    textAlign: "center",
  },
});
