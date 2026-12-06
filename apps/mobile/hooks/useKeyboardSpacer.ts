import { useCallback, useEffect, useRef } from "react";
import { Keyboard, LayoutChangeEvent, Platform } from "react-native";
import {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const CUBIC_EASE_OUT = Easing.bezier(0.22, 1, 0.36, 1);

interface UseKeyboardSpacerOptions {
  /** Extra padding to keep below the bottom bar when the keyboard is closed. */
  closedExtraBottom?: number;
  /** Optional callback fired when keyboard opens (e.g. to scroll a list). */
  onKeyboardShow?: (keyboardHeight: number) => void;
}

/**
 * Smooth, cross-platform keyboard avoidance modeled after the auth screen's
 * Reanimated + Keyboard.addListener pattern.
 *
 * Handles:
 * - iOS (`keyboardWillShow` / `keyboardWillHide`) with frame-matched timing
 * - Android edge-to-edge (where `softwareKeyboardLayoutMode: "resize"` does not shrink the root)
 * - Android legacy `adjustResize` (automatically subtracts any OS window shrink so there is never a double gap)
 *
 * Attach `onRootLayout` to the screen's root `flex: 1` container (with `SafeAreaView edges={["top"]}`),
 * and render `<Animated.View style={keyboardSpacerStyle} />` directly beneath your bottom toolbar/composer.
 */
export function useKeyboardSpacer(options: UseKeyboardSpacerOptions = {}) {
  const { closedExtraBottom = 0, onKeyboardShow } = options;
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();

  const closedHeight = insets.bottom + closedExtraBottom;
  const spacerHeight = useSharedValue(closedHeight);

  const maxRootHeightRef = useRef<number>(0);
  const currentRootHeightRef = useRef<number>(0);
  const activeKbHeightRef = useRef<number>(0);
  const onShowRef = useRef(onKeyboardShow);
  onShowRef.current = onKeyboardShow;

  const animateTo = useCallback(
    (target: number, durationMs: number) => {
      if (reducedMotion) {
        spacerHeight.value = target;
      } else {
        spacerHeight.value = withTiming(target, {
          duration: durationMs,
          easing: CUBIC_EASE_OUT,
        });
      }
    },
    [reducedMotion, spacerHeight],
  );

  const computeOpenTarget = useCallback((kbHeight: number) => {
    if (Platform.OS === "ios") {
      return kbHeight;
    }
    // On Android, subtract any height the OS already shrank via adjustResize
    const alreadyResized =
      maxRootHeightRef.current > 0 && currentRootHeightRef.current > 0
        ? Math.max(0, maxRootHeightRef.current - currentRootHeightRef.current)
        : 0;
    return Math.max(0, kbHeight - alreadyResized);
  }, []);

  // Keep closed resting height synced when safe area insets settle
  useEffect(() => {
    if (activeKbHeightRef.current === 0) {
      spacerHeight.value = closedHeight;
    }
  }, [closedHeight, spacerHeight]);

  const onRootLayout = useCallback(
    (e: LayoutChangeEvent) => {
      const h = e.nativeEvent.layout.height;
      if (h <= 0) return;

      currentRootHeightRef.current = h;
      if (activeKbHeightRef.current === 0) {
        if (h > maxRootHeightRef.current) {
          maxRootHeightRef.current = h;
        }
      } else {
        // Reconcile immediately if Android adjustResize finished after keyboardDidShow
        const adjusted = computeOpenTarget(activeKbHeightRef.current);
        animateTo(adjusted, 180);
      }
    },
    [animateTo, computeOpenTarget],
  );

  useEffect(() => {
    const showEvent =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

    const showSub = Keyboard.addListener(showEvent, (e) => {
      const kbHeight = e?.endCoordinates?.height || 0;
      if (kbHeight <= 0) return;

      activeKbHeightRef.current = kbHeight;
      const target = computeOpenTarget(kbHeight);
      const durationMs =
        Platform.OS === "ios" ? Math.max(e?.duration || 260, 220) : 260;

      animateTo(target, durationMs);
      onShowRef.current?.(kbHeight);
    });

    const hideSub = Keyboard.addListener(hideEvent, (e) => {
      if (Platform.OS === "android" && Keyboard.isVisible?.()) {
        return;
      }
      activeKbHeightRef.current = 0;
      const durationMs =
        Platform.OS === "ios" ? Math.max(e?.duration || 240, 200) : 220;

      animateTo(closedHeight, durationMs);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [animateTo, closedHeight, computeOpenTarget]);

  const keyboardSpacerStyle = useAnimatedStyle(() => ({
    height: spacerHeight.value,
  }));

  return {
    onRootLayout,
    keyboardSpacerStyle,
    insets,
  };
}
