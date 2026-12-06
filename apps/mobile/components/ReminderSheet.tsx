import { PRIMARY } from "@/constants";
import { ALL_OFFSETS_PRESETS, formatOffsetLabel, ReminderTarget } from "@/notifications";
import {
  BottomSheet,
  BottomSheetScrollView,
} from "@expo/ui/community/bottom-sheet";
import { Host, Switch } from "@expo/ui";
import { Switch as ComposeSwitch } from "@expo/ui/jetpack-compose";
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export interface ReminderSheetProps {
  visible: boolean;
  target: ReminderTarget;
  activeOffsets: number[];
  onToggleOffset: (offsetMin: number) => void;
  onDisableAll: () => void;
  onClose: () => void;
  isDark?: boolean;
}

export function ReminderSheet({
  visible,
  target,
  activeOffsets,
  onToggleOffset,
  onDisableAll,
  onClose,
  isDark = false,
}: ReminderSheetProps) {
  const insets = useSafeAreaInsets();

  if (!visible) return null;

  const now = Date.now();
  const containerBg = isDark ? "#18181b" : "#ffffff";
  const textColor = isDark ? "#ffffff" : "#09090b";
  const subTextColor = isDark ? "#a1a1aa" : "#71717a";
  const borderColor = isDark ? "#27272a" : "#f1f5f9";
  const rowBorder = isDark ? "#27272a" : "#f4f4f5";

  return (
    <BottomSheet
      index={0}
      snapPoints={["50%", "85%"]}
      enableDynamicSizing={false}
      enablePanDownToClose
      onClose={onClose}
      backgroundStyle={{ backgroundColor: containerBg }}
    >
      <BottomSheetScrollView
        style={styles.sheetScroll}
        contentContainerStyle={[
          styles.sheetBody,
          { paddingBottom: Math.max(insets.bottom, 24) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={[styles.headerRow, { borderBottomColor: borderColor }]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.sheetTitle, { color: textColor }]} numberOfLines={1}>
              Reminders
            </Text>
            <Text style={[styles.sheetSubtitle, { color: subTextColor }]} numberOfLines={1}>
              {target.title}
            </Text>
          </View>

          <Pressable
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            onPress={onClose}
            style={styles.closeBtn}
          >
            <Ionicons
              name="close"
              size={22}
              color={isDark ? "#d4d4d8" : "#52525b"}
            />
          </Pressable>
        </View>

        {/* Offsets Switch List with Native @expo/ui Switch */}
        <View style={styles.offsetsList}>
          {ALL_OFFSETS_PRESETS.map((offset, idx) => {
            const fireAt = target.startsAt - offset * 60_000;
            const isPast = fireAt <= now + 5_000;
            const isEnabled = activeOffsets.includes(offset) && !isPast;
            const isLast = idx === ALL_OFFSETS_PRESETS.length - 1;

            return (
              <View
                key={offset}
                style={[
                  styles.offsetRow,
                  !isLast && {
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderBottomColor: rowBorder,
                  },
                  isPast && { opacity: 0.4 },
                ]}
              >
                <View style={styles.offsetLabelCol}>
                  <Text
                    style={[
                      styles.offsetTitle,
                      { color: isPast ? subTextColor : textColor },
                    ]}
                  >
                    {formatOffsetLabel(offset)}
                  </Text>
                  {isPast ? (
                    <Text style={[styles.offsetStatusText, { color: subTextColor }]}>
                      Already past
                    </Text>
                  ) : (
                    <Text style={[styles.offsetStatusText, { color: subTextColor }]}>
                      {new Date(fireAt).toLocaleTimeString([], {
                        hour: "numeric",
                        minute: "2-digit",
                        weekday: "short",
                      })}
                    </Text>
                  )}
                </View>

                <Host matchContents style={styles.switchHost}>
                  {Platform.OS === "android" ? (
                    <ComposeSwitch
                      value={isEnabled}
                      enabled={!isPast}
                      onCheckedChange={() => onToggleOffset(offset)}
                      colors={{
                        checkedTrackColor: PRIMARY,
                        checkedThumbColor: "#ffffff",
                        uncheckedTrackColor: isDark ? "#27272a" : "#e2e8f0",
                        uncheckedThumbColor: "#ffffff",
                        disabledCheckedTrackColor: `${PRIMARY}66`,
                        disabledUncheckedTrackColor: isDark ? "#18181b" : "#f1f5f9",
                      }}
                    />
                  ) : (
                    <Switch
                      value={isEnabled}
                      disabled={isPast}
                      onValueChange={() => onToggleOffset(offset)}
                    />
                  )}
                </Host>
              </View>
            );
          })}
        </View>

        {/* Footer: Turn Off All Reminders (matches AppButton size="lg" pill shape) */}
        <View style={styles.footerWrap}>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              onDisableAll();
              onClose();
            }}
            android_ripple={{
              color: "rgba(239, 68, 68, 0.18)",
              borderless: false,
              foreground: true,
            }}
            style={({ pressed }) => [
              styles.turnOffBtn,
              {
                backgroundColor: isDark
                  ? "rgba(239, 68, 68, 0.14)"
                  : "rgba(239, 68, 68, 0.08)",
                borderColor: isDark
                  ? "rgba(239, 68, 68, 0.28)"
                  : "rgba(239, 68, 68, 0.22)",
                opacity: pressed && Platform.OS === "ios" ? 0.78 : 1,
                transform: [{ scale: pressed ? 0.985 : 1 }],
              },
            ]}
          >
            <Ionicons
              name="notifications-off-outline"
              size={18}
              color="#ef4444"
            />
            <Text style={styles.turnOffText} numberOfLines={1}>
              Turn off all reminders
            </Text>
          </Pressable>
        </View>
      </BottomSheetScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  sheetScroll: {
    width: "100%",
  },
  sheetBody: {
    width: "100%",
    paddingHorizontal: 20,
    paddingTop: 4,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: "700",
    letterSpacing: -0.2,
  },
  sheetSubtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  offsetsList: {
    marginTop: 4,
  },
  offsetRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
  },
  offsetLabelCol: {
    flex: 1,
    paddingRight: 12,
  },
  offsetTitle: {
    fontSize: 15,
    fontWeight: "600",
  },
  offsetStatusText: {
    fontSize: 12,
    marginTop: 2,
  },
  switchHost: {
    minWidth: 48,
    minHeight: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  footerWrap: {
    paddingTop: 16,
    paddingBottom: 6,
    width: "100%",
  },
  turnOffBtn: {
    width: "100%",
    height: 56,
    minHeight: 56,
    borderRadius: 9999,
    borderWidth: 1,
    overflow: "hidden",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 24,
  },
  turnOffText: {
    color: "#ef4444",
    fontSize: 16,
    fontWeight: "600",
    lineHeight: 22,
    includeFontPadding: false,
    textAlignVertical: "center",
  },
});
