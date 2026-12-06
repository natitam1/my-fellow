import { ImageViewerModal } from "@/components/ImageViewerModal";
import { ProfileLink } from "@/components/profile/ProfileLink";
import { ProfileSkeleton } from "@/components/profile/ProfileSkeleton";
import { NativeBackButton } from "@/components/ui/NativeBackButton";
import { PRIMARY } from "@/constants/colors";
import { useTheme } from "@/context/ThemeContext";
import { useKeyboardSpacer } from "@/hooks/useKeyboardSpacer";
import {
  CommunityComment,
  useCommunityStore,
} from "@/stores/community.store";
import { useUserStore } from "@/stores/user.store";
import { getPrefilledAvatar } from "@/utils/avatar";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { Image as ExpoImage } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useEffect, useRef, useState } from "react";
import {
  FlatList,
  Platform,
  Share,
  StyleSheet,
  Text,
  TextInput,
  type TextInputInstance,
  TouchableOpacity,
  View,
} from "react-native";
import Animated from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";

export default function PostDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const { user } = useUserStore();
  const commentInputRef = useRef<TextInputInstance | null>(null);
  const { onRootLayout, keyboardSpacerStyle } = useKeyboardSpacer();

  const post = useCommunityStore((s) => s.getPostById(id as string));
  const fetchPostThread = useCommunityStore((s) => s.fetchPostThread);
  const toggleLike = useCommunityStore((s) => s.toggleLike);
  const toggleBookmark = useCommunityStore((s) => s.toggleBookmark);
  const addComment = useCommunityStore((s) => s.addComment);
  const toggleLikeComment = useCommunityStore((s) => s.toggleLikeComment);

  const [commentText, setCommentText] = useState("");
  const [commentFocused, setCommentFocused] = useState(false);
  const [lightboxVisible, setLightboxVisible] = useState(false);
  const [loading, setLoading] = useState(!post);
  const [ancestors, setAncestors] = useState<any[]>([]);

  useEffect(() => {
    if (id) {
      fetchPostThread(id)
        .then((result) => {
          if (result?.ancestors) {
            setAncestors(result.ancestors);
          }
        })
        .finally(() => {
          setLoading(false);
        });
    }
  }, [id, fetchPostThread]);

  const textColor = isDark ? "#f4f4f5" : "#18181b";
  const mutedColor = isDark ? "#a1a1aa" : "#52525b";
  const borderColor = isDark ? "#27272a" : "#e4e4e7";
  const bg = isDark ? "#09090b" : "#ffffff";
  const inputBg = isDark ? "#18181b" : "#f4f4f5";

  const userAvatar =
    user?.profileImage ||
    getPrefilledAvatar(user?.phoneNumber || user?.id);

  if (loading && !post) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: bg }]}>
        <View style={{ paddingTop: 16 }}>
          <ProfileSkeleton variant="posts" isDark={isDark} />
        </View>
      </SafeAreaView>
    );
  }

  if (!post) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: bg }]}>
        <View style={styles.notFoundContainer}>
          <Ionicons name="alert-circle-outline" size={48} color={mutedColor} />
          <Text style={[styles.notFoundTitle, { color: textColor }]}>Post Not Found</Text>
          <TouchableOpacity
            onPress={() => router.back()}
            style={[styles.backHomeBtn, { backgroundColor: PRIMARY }]}
          >
            <Text style={styles.backHomeText}>Back to Community</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const handleShare = async () => {
    try {
      Haptics.selectionAsync().catch(() => {});
      await Share.share({
        message: `${post.content}\n\n— ${post.authorName} on 4 Kilo Fellowship\nmy-fellow://community/${post.id}`,
      });
    } catch {}
  };

  const handleSendComment = () => {
    if (!commentText.trim()) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    const newComment: CommunityComment = {
      id: `c-${Date.now()}`,
      postId: post.id,
      authorId: user?.id || "user-current",
      authorName: user?.fullName || "Fellowship Member",
      authorHandle: user?.telegramUserName
        ? `@${user.telegramUserName.replace(/^@/, "")}`
        : `@${(user?.fullName || "member").toLowerCase().replace(/\s+/g, "")}`,
      authorAvatar: userAvatar,
      timestamp: "Just now",
      content: commentText.trim(),
      likesCount: 0,
      isLiked: false,
    };

    addComment(post.id, newComment);
    setCommentText("");
  };

  const commentsList = post.comments || [];

  return (
    <SafeAreaView
      onLayout={onRootLayout}
      style={[styles.container, { backgroundColor: bg }]}
      edges={["top"]}
    >
      <StatusBar style={isDark ? "light" : "dark"} />

      {/* Header */}
      <View style={[styles.topHeader, { borderBottomColor: borderColor }]}>
        <NativeBackButton />

        <Text style={[styles.headerTitle, { color: textColor }]}>Post</Text>

        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Share post"
          activeOpacity={0.7}
          onPress={handleShare}
          hitSlop={8}
          style={styles.headerBtn}
        >
          <Ionicons name={Platform.OS === "ios" ? "share-outline" : "share-social-outline"} size={20} color={textColor} />
        </TouchableOpacity>
      </View>

      <View style={{ flex: 1 }}>
        <FlatList
          data={commentsList}
          keyExtractor={(item) => item.id}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          contentContainerStyle={{ paddingBottom: 24 }}
          ListHeaderComponent={
            <>
              {ancestors.map((anc) => (
                <View
                  key={anc.id}
                  style={{
                    paddingHorizontal: 16,
                    paddingTop: 14,
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderBottomColor: borderColor,
                  }}
                >
                  <View style={{ flexDirection: "row" }}>
                    <ProfileLink
                      user={{
                        id: anc.authorId || "user-fellowship",
                        name: anc.authorName,
                        username: anc.authorHandle,
                        avatarUrl: anc.authorAvatar,
                      }}
                      size={40}
                    />
                    <View style={{ flex: 1, marginLeft: 10 }}>
                      <View style={{ flexDirection: "row", alignItems: "center" }}>
                        <Text
                          style={{
                            fontWeight: "700",
                            color: textColor,
                            fontSize: 15,
                          }}
                        >
                          {anc.authorName}
                        </Text>
                        <Text
                          style={{
                            color: mutedColor,
                            fontSize: 13,
                            marginLeft: 6,
                          }}
                        >
                          {anc.authorHandle}
                        </Text>
                        <Text
                          style={{
                            color: mutedColor,
                            fontSize: 13,
                            marginLeft: 6,
                          }}
                        >
                          · {anc.timestamp}
                        </Text>
                      </View>
                      <Text
                        style={{
                          color: textColor,
                          fontSize: 15,
                          marginTop: 4,
                          lineHeight: 20,
                        }}
                      >
                        {anc.content}
                      </Text>
                    </View>
                  </View>
                  <View
                    style={{
                      width: 2,
                      height: 14,
                      backgroundColor: borderColor,
                      marginLeft: 20,
                      marginTop: 6,
                    }}
                  />
                </View>
              ))}

              <View style={[styles.postDetailCard, { borderBottomColor: borderColor }]}>
              {/* Author Row */}
              <View style={styles.authorRow}>
                <ProfileLink
                  user={{
                    id: post.authorId || "user-fellowship",
                    name: post.authorName,
                    username: post.authorHandle,
                    avatarUrl: post.authorAvatar,
                    team: post.authorTeam,
                  }}
                  size={46}
                />
                <View style={styles.authorCol}>
                  <ProfileLink
                    user={{
                      id: post.authorId || "user-fellowship",
                      name: post.authorName,
                      username: post.authorHandle,
                      avatarUrl: post.authorAvatar,
                      team: post.authorTeam,
                    }}
                    showAvatar={false}
                  >
                    <View style={styles.authorNameRow}>
                      <Text style={[styles.authorName, { color: textColor }]}>
                        {post.authorName}
                      </Text>
                      {post.isVerified && (
                        <Ionicons
                          name="checkmark-circle"
                          size={16}
                          color={PRIMARY}
                          style={{ marginLeft: 4 }}
                        />
                      )}
                    </View>
                    <Text style={[styles.authorHandle, { color: mutedColor }]}>
                      {post.authorHandle} · {post.authorTeam || "Fellowship Member"}
                    </Text>
                  </ProfileLink>
                </View>
              </View>

              {/* Main Content Body */}
              <Text style={[styles.postBodyText, { color: textColor }]}>
                {post.content}
              </Text>

              {/* Attached Image */}
              {post.image && (
                <TouchableOpacity
                  activeOpacity={0.9}
                  onPress={() => setLightboxVisible(true)}
                  style={styles.postImageWrap}
                >
                  <ExpoImage
                    source={
                      typeof post.image === "string" ? { uri: post.image } : post.image
                    }
                    style={styles.postDetailImg}
                    contentFit="cover"
                  />
                </TouchableOpacity>
              )}

              {/* Full Timestamp & Location */}
              <View style={styles.timestampRow}>
                <Text style={[styles.timestampText, { color: mutedColor }]}>
                  {post.timestamp} · Addis Ababa, AAU 4 Kilo
                </Text>
              </View>

              {/* Engagement Stats Bar */}
              <View style={[styles.metricsBar, { borderTopColor: borderColor, borderBottomColor: borderColor }]}>
                <Text style={[styles.metricStat, { color: textColor }]}>
                  <Text style={styles.metricBold}>{post.likesCount}</Text>{" "}
                  <Text style={{ color: mutedColor }}>Likes</Text>
                </Text>
                <Text style={[styles.metricStat, { color: textColor }]}>
                  <Text style={styles.metricBold}>{post.repliesCount}</Text>{" "}
                  <Text style={{ color: mutedColor }}>Comments</Text>
                </Text>
              </View>

              {/* Post Action Buttons Row */}
              <View style={styles.actionRow}>
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    commentInputRef.current?.focus();
                  }}
                  style={styles.actionBtn}
                >
                  <Ionicons name="chatbubble-outline" size={20} color={mutedColor} />
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                    toggleLike(post.id);
                  }}
                  style={styles.actionBtn}
                >
                  <Ionicons
                    name={post.isLiked ? "heart" : "heart-outline"}
                    size={21}
                    color={post.isLiked ? "#f91880" : mutedColor}
                  />
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                    toggleBookmark(post.id);
                  }}
                  style={styles.actionBtn}
                >
                  <Ionicons
                    name={post.isBookmarked ? "bookmark" : "bookmark-outline"}
                    size={20}
                    color={post.isBookmarked ? PRIMARY : mutedColor}
                  />
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={handleShare}
                  style={styles.actionBtn}
                >
                  <Ionicons name="share-outline" size={20} color={mutedColor} />
                </TouchableOpacity>
              </View>

              {/* Discussion Header */}
              <View style={styles.discussionHeader}>
                <Text style={[styles.discussionTitle, { color: textColor }]}>
                  Discussion ({commentsList.length})
                </Text>
              </View>
            </View>
          </>
        }
          ListEmptyComponent={
            <View style={styles.emptyCommentsWrap}>
              <Ionicons name="chatbubbles-outline" size={36} color={mutedColor} />
              <Text style={[styles.emptyCommentsText, { color: mutedColor }]}>
                No replies yet. Be the first to share an encouraging thought or prayer.
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <View style={[styles.commentRow, { borderBottomColor: borderColor }]}>
              <ProfileLink
                user={{
                  id: item.authorId,
                  name: item.authorName,
                  username: item.authorHandle,
                  avatarUrl: item.authorAvatar,
                }}
                size={36}
              />
              <View style={styles.commentContentCol}>
                <ProfileLink
                  user={{
                    id: item.authorId,
                    name: item.authorName,
                    username: item.authorHandle,
                    avatarUrl: item.authorAvatar,
                  }}
                  showAvatar={false}
                >
                  <View style={styles.commentAuthorRow}>
                    <Text style={[styles.commentAuthorName, { color: textColor }]}>
                      {item.authorName}
                    </Text>
                    <Text style={[styles.commentHandle, { color: mutedColor }]}>
                      {item.authorHandle} · {item.timestamp}
                    </Text>
                  </View>
                </ProfileLink>
                <Text style={[styles.commentText, { color: textColor }]}>
                  {item.content}
                </Text>
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => toggleLikeComment(post.id, item.id)}
                  style={styles.commentLikeBtn}
                >
                  <Ionicons
                    name={item.isLiked ? "heart" : "heart-outline"}
                    size={15}
                    color={item.isLiked ? "#f91880" : mutedColor}
                  />
                  {item.likesCount > 0 && (
                    <Text
                      style={[
                        styles.commentLikesCount,
                        { color: item.isLiked ? "#f91880" : mutedColor },
                      ]}
                    >
                      {item.likesCount}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          )}
        />

        {/* Pinned Bottom Comment Composer */}
        <View
          style={[
            styles.bottomComposer,
            {
              backgroundColor: bg,
              borderTopColor: borderColor,
            },
          ]}
        >
          <ExpoImage
            source={{ uri: userAvatar }}
            style={styles.composerAvatar}
            contentFit="cover"
          />
          <View
            style={[
              styles.composerInputWrap,
              {
                backgroundColor: commentFocused
                  ? isDark
                    ? "#18181b"
                    : "#ffffff"
                  : inputBg,
                borderColor: commentFocused ? PRIMARY : borderColor,
              },
            ]}
          >
            <TextInput
              ref={commentInputRef}
              value={commentText}
              onChangeText={setCommentText}
              onFocus={() => setCommentFocused(true)}
              onBlur={() => setCommentFocused(false)}
              placeholder={`Reply to ${post.authorName}`}
              placeholderTextColor={mutedColor}
              multiline
              style={[styles.composerInput, { color: textColor }]}
            />
          </View>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={handleSendComment}
            disabled={!commentText.trim()}
            accessibilityRole="button"
            accessibilityLabel="Send reply"
            style={[
              styles.sendCommentBtn,
              {
                backgroundColor: commentText.trim()
                  ? PRIMARY
                  : isDark
                    ? "rgba(255, 103, 25, 0.3)"
                    : "rgba(255, 103, 25, 0.4)",
              },
            ]}
          >
            <Ionicons name="paper-plane" size={16} color="#ffffff" />
          </TouchableOpacity>
        </View>

        {/* Smooth Reanimated keyboard spacer (matches auth screen keyboard handling) */}
        <Animated.View style={keyboardSpacerStyle} />
      </View>

      {/* Lightbox for post media */}
      <ImageViewerModal
        visible={lightboxVisible}
        imageUri={post.image}
        caption={post.content}
        authorName={post.authorName}
        onClose={() => setLightboxVisible(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
  },
  postDetailCard: {
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  authorRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  authorAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#e2e8f0",
  },
  authorCol: {
    marginLeft: 12,
    flex: 1,
  },
  authorNameRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  authorName: {
    fontSize: 16,
    fontWeight: "700",
  },
  authorHandle: {
    fontSize: 13,
    marginTop: 2,
  },
  postBodyText: {
    fontSize: 17,
    lineHeight: 25,
    marginBottom: 14,
  },
  postImageWrap: {
    borderRadius: 16,
    overflow: "hidden",
    marginBottom: 14,
  },
  postDetailImg: {
    width: "100%",
    height: 220,
    borderRadius: 16,
  },
  timestampRow: {
    marginBottom: 14,
  },
  timestampText: {
    fontSize: 13,
  },
  metricsBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 20,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  metricStat: {
    fontSize: 14,
    fontVariant: ["tabular-nums"],
  },
  metricBold: {
    fontWeight: "600",
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    paddingVertical: 10,
  },
  actionBtn: {
    padding: 8,
  },
  discussionHeader: {
    paddingTop: 16,
    paddingBottom: 8,
  },
  discussionTitle: {
    fontSize: 16,
    fontWeight: "700",
  },
  commentRow: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  commentAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#e2e8f0",
  },
  commentContentCol: {
    flex: 1,
  },
  commentAuthorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 4,
  },
  commentAuthorName: {
    fontSize: 14,
    fontWeight: "700",
  },
  commentHandle: {
    fontSize: 12,
  },
  commentText: {
    fontSize: 14,
    lineHeight: 20,
  },
  commentLikeBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 6,
    alignSelf: "flex-start",
  },
  commentLikesCount: {
    fontSize: 12,
  },
  emptyCommentsWrap: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    paddingVertical: 40,
    gap: 10,
  },
  emptyCommentsText: {
    fontSize: 13,
    textAlign: "center",
    lineHeight: 18,
  },
  bottomComposer: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  composerAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#e4e4e7",
  },
  composerInputWrap: {
    flex: 1,
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
    maxHeight: 96,
  },
  composerInput: {
    fontSize: 15,
    lineHeight: 20,
    padding: 0,
  },
  sendCommentBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
  },
  notFoundContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  notFoundTitle: {
    fontSize: 18,
    fontWeight: "700",
  },
  backHomeBtn: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
  },
  backHomeText: {
    color: "#ffffff",
    fontWeight: "700",
  },
});
