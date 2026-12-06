import React, { useEffect, useRef, useState } from "react";
import { Link } from "expo-router";
import { Platform, Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from "react-native";
import { Image } from "expo-image";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { PRIMARY } from "@/constants/colors";
import { USE_APPLE_ZOOM } from "@/lib/transitions";
import { getPrefilledAvatar } from "@/utils/avatar";

export interface ProfileSeed {
  id: string;
  name?: string;
  username?: string;
  avatarUrl?: string | any;
  blurhash?: string;
  team?: string;
  department?: string;
}

export interface ProfileLinkProps {
  user: ProfileSeed;
  size?: number;
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  showAvatar?: boolean;
  showStatusDot?: boolean;
  statusDotBorderColor?: string;
}

/**
 * Universal Entry Point for Profile Navigation (Section 5.1).
 *
 * Implements:
 * 1. UI-thread instant touch feedback (< 1 frame latency).
 * 2. Pre-fetching avatar into disk/memory cache during the finger-down window.
 * 3. Seed route parameters for Frame-1 instant header render with zero flash.
 * 4. Native iOS 18+ AppleZoom transition source wrapping the avatar.
 * 5. Minimum 44x44 touch target via hitSlop.
 */
export function ProfileLink({
  user,
  size = 40,
  children,
  style,
  showAvatar = true,
  showStatusDot = false,
  statusDotBorderColor = "#ffffff",
}: ProfileLinkProps) {
  const pressed = useSharedValue(0);
  const lastNavTime = useRef(0);

  const animatedTouchStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - pressed.value * 0.04 }],
    opacity: 1 - pressed.value * 0.12,
  }));

  const handlePressIn = () => {
    pressed.value = withTiming(1, { duration: 70 });

    // Free speed image prefetching during press-down window
    if (typeof user.avatarUrl === "string" && user.avatarUrl.startsWith("http")) {
      try {
        Image.prefetch(user.avatarUrl, "memory-disk");
      } catch {}
    }
  };

  const handlePressOut = () => {
    pressed.value = withTiming(0, { duration: 110 });
  };

  const cleanIdentifier = (user.id || user.username || user.name || "")
    .replace(/^@/, "")
    .toLowerCase();
  const isOfficialAccount = [
    "fellow",
    "user-fellowship",
    "4kilofellowship",
    "4kilo_fellowship",
    "aau4kilofellowship",
  ].includes(cleanIdentifier);

  const fallbackUrl = getPrefilledAvatar(
    user.id || user.name || user.username || "fellow"
  );
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [user.avatarUrl]);

  const resolvedAvatar = isOfficialAccount
    ? require("@/assets/images/logo-primary.png")
    : !imgError &&
      user.avatarUrl &&
      typeof user.avatarUrl === "string" &&
      user.avatarUrl.trim() !== ""
      ? user.avatarUrl.trim()
      : !imgError && typeof user.avatarUrl === "object" && user.avatarUrl !== null
      ? user.avatarUrl
      : fallbackUrl;

  const avatarSource =
    typeof resolvedAvatar === "string"
      ? { uri: resolvedAvatar }
      : resolvedAvatar;

  const initialLetter = (
    user.name?.trim() ||
    user.username?.replace(/^@/, "").trim() ||
    "F"
  )
    .charAt(0)
    .toUpperCase();

  const hitSlopPadding = Math.max(0, (44 - size) / 2);

  const routeParams: Record<string, string> = {
    id: isOfficialAccount ? "fellow" : user.id || "user-fellowship",
    name: isOfficialAccount ? "Fellow" : user.name || "",
    username: isOfficialAccount ? "fellow" : user.username || "",
    avatar: typeof resolvedAvatar === "string" ? resolvedAvatar : "",
    blurhash: user.blurhash || "",
    team: user.team || "",
    department: user.department || "",
    srcSize: String(size),
  };

  const dotSize = Math.max(10, Math.round(size * 0.22));

  // Avatar component with fixed circular bounds
  const avatarElement = showAvatar ? (
    <View
      style={{
        width: size,
        height: size,
        position: "relative",
      }}
      collapsable={false}
    >
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          overflow: "hidden",
          backgroundColor: isOfficialAccount ? "#ffffff" : "#ffedd5",
          borderWidth: isOfficialAccount ? StyleSheet.hairlineWidth : 0,
          borderColor: isOfficialAccount ? "rgba(15, 23, 42, 0.12)" : "transparent",
          alignItems: "center",
          justifyContent: "center",
          padding: isOfficialAccount ? Math.max(3, Math.round(size * 0.1)) : 0,
        }}
        collapsable={false}
      >
        {/* Instant Letter Avatar Fallback - always present underneath or when network fails */}
        {!isOfficialAccount && (
          <Text
            style={{
              fontSize: Math.round(size * 0.42),
              fontWeight: "700",
              color: PRIMARY,
              position: "absolute",
            }}
          >
            {initialLetter}
          </Text>
        )}

        <Image
          source={avatarSource}
          placeholder={user.blurhash ? { blurhash: user.blurhash } : undefined}
          cachePolicy="memory-disk"
          contentFit={isOfficialAccount ? "contain" : "cover"}
          onError={() => setImgError(true)}
          style={
            isOfficialAccount
              ? { width: "100%", height: "100%" }
              : { width: size, height: size, borderRadius: size / 2 }
          }
          transition={150}
        />
      </View>
      {showStatusDot && (
        <View
          style={{
            position: "absolute",
            bottom: 1,
            right: 1,
            width: dotSize,
            height: dotSize,
            borderRadius: dotSize / 2,
            backgroundColor: "#22c55e",
            borderWidth: 2,
            borderColor: statusDotBorderColor,
          }}
        />
      )}
    </View>
  ) : null;

  const AppleZoom = (Link as any)?.AppleZoom;

  return (
    <Link
      asChild
      href={{
        pathname: "/community/user/[id]",
        params: routeParams,
      }}
    >
      <Pressable
        hitSlop={
          showAvatar
            ? {
                top: hitSlopPadding,
                bottom: hitSlopPadding,
                left: hitSlopPadding,
                right: hitSlopPadding,
              }
            : undefined
        }
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        onPress={(e) => {
          // Debounce rapid double-tap to avoid navigation push duplication
          const now = Date.now();
          if (now - lastNavTime.current < 600) {
            e.preventDefault();
            return;
          }
          lastNavTime.current = now;
        }}
        style={StyleSheet.flatten([styles.container, style])}
        accessibilityRole="button"
        accessibilityLabel={`View ${user.name || user.username || "profile"}`}
      >
        <Animated.View style={[styles.innerRow, animatedTouchStyle]}>
          {showAvatar ? (
            USE_APPLE_ZOOM && Platform.OS === "ios" && AppleZoom ? (
              React.createElement(AppleZoom, null, avatarElement)
            ) : (
              avatarElement
            )
          ) : null}
          {children}
        </Animated.View>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  container: {
    justifyContent: "flex-start",
    alignItems: "flex-start",
  },
  innerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-start",
    flexShrink: 1,
    maxWidth: "100%",
  },
});
