import React from "react";
import { Dimensions, StyleSheet, View } from "react-native";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

interface ProfileSkeletonProps {
  variant?: "grid" | "stats" | "bio" | "posts";
  isDark?: boolean;
}

export function ProfileSkeleton({
  variant = "grid",
  isDark = false,
}: ProfileSkeletonProps) {
  const placeholderBg = isDark ? "#232325" : "#e5e7eb";

  if (variant === "grid") {
    const cellSize = (SCREEN_WIDTH - 36) / 3;
    return (
      <View style={styles.gridContainer}>
        {Array.from({ length: 9 }).map((_, idx) => (
          <View
            key={idx}
            style={[
              styles.gridCell,
              {
                width: cellSize,
                height: cellSize,
                backgroundColor: placeholderBg,
              },
            ]}
          />
        ))}
      </View>
    );
  }

  if (variant === "stats") {
    return (
      <View style={styles.statsRow}>
        {Array.from({ length: 3 }).map((_, idx) => (
          <View key={idx} style={styles.statCol}>
            <View
              style={[
                styles.statNum,
                { backgroundColor: placeholderBg },
              ]}
            />
            <View
              style={[
                styles.statLabel,
                { backgroundColor: placeholderBg },
              ]}
            />
          </View>
        ))}
      </View>
    );
  }

  if (variant === "posts") {
    return (
      <View style={styles.postsContainer}>
        {Array.from({ length: 3 }).map((_, idx) => (
          <View key={idx} style={styles.postSkeletonRow}>
            <View
              style={[
                styles.postAvatar,
                { backgroundColor: placeholderBg },
              ]}
            />
            <View style={{ flex: 1, gap: 8 }}>
              <View
                style={[
                  styles.postLineHeader,
                  { width: "40%", backgroundColor: placeholderBg },
                ]}
              />
              <View
                style={[
                  styles.postLineText,
                  { width: "92%", backgroundColor: placeholderBg },
                ]}
              />
              <View
                style={[
                  styles.postLineText,
                  { width: "68%", backgroundColor: placeholderBg },
                ]}
              />
            </View>
          </View>
        ))}
      </View>
    );
  }

  return (
    <View style={styles.bioContainer}>
      <View
        style={[
          styles.bioLine,
          { width: "90%", backgroundColor: placeholderBg },
        ]}
      />
      <View
        style={[
          styles.bioLine,
          { width: "70%", backgroundColor: placeholderBg, marginTop: 6 },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  gridContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingHorizontal: 12,
    paddingTop: 12,
    gap: 6,
  },
  gridCell: {
    borderRadius: 10,
  },
  statsRow: {
    flexDirection: "row",
    justifyContent: "space-around",
    paddingVertical: 12,
    paddingHorizontal: 20,
  },
  statCol: {
    alignItems: "center",
  },
  statNum: {
    width: 32,
    height: 16,
    borderRadius: 4,
    marginBottom: 4,
  },
  statLabel: {
    width: 50,
    height: 12,
    borderRadius: 3,
  },
  bioContainer: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  bioLine: {
    height: 14,
    borderRadius: 4,
  },
  postsContainer: {
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  postSkeletonRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 24,
  },
  postAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  postLineHeader: {
    height: 14,
    borderRadius: 4,
  },
  postLineText: {
    height: 12,
    borderRadius: 4,
  },
});
