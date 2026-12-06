import { ImageViewerModal } from "@/components/ImageViewerModal";
import { ProfileLink } from "@/components/profile/ProfileLink";
import { NativeBackButton } from "@/components/ui/NativeBackButton";
import { ProfileSkeleton } from "@/components/profile/ProfileSkeleton";
import { LongPressAvatar, closeAvatarPreview } from "@/components/avatar-preview";
import { PRIMARY } from "@/constants/colors";
import { useTheme } from "@/context/ThemeContext";
import { useAfterTransition } from "@/hooks/useAfterTransition";
import { ProfileSeed, useProfile } from "@/hooks/useProfile";
import { socialApi } from "@/services/socialApi";
import {
  actorToMemberProfile,
  apiPostToCommunityPost,
  CommunityPost,
  isActorIdOrHandle,
  useCommunityStore,
} from "@/stores/community.store";
import { useProgramsStore } from "@/stores/programs.store";
import { useUserStore } from "@/stores/user.store";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { Image as ExpoImage } from "expo-image";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Dimensions,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { TabView, TabBar } from "react-native-tab-view";

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");
const OFFICIAL_LOGO = require("@/assets/images/logo-primary.png");

const OFFICIAL_BANNER_VERSE =
  "¹³ ስለዚህ ልባችሁን አዘጋጁ፤ ራሳችሁንም ግዙ፤ ተስፋችሁን ኢየሱስ ክርስቶስ ሲገለጥ ለእናንተ በሚሰጠው ጸጋ ላይ ሙሉ በሙሉ አድርጉ።";
const OFFICIAL_BANNER_REFERENCE = "1ኛ የጴጥሮስ መልእክት 1:13";

const TAB_ROUTES = [
  { key: "posts", title: "Reflections" },
  { key: "media", title: "Media" },
  { key: "ministry", title: "Ministry" },
  { key: "likes", title: "Likes" },
];

export default function MemberProfileScreen() {
  const rawParams = useLocalSearchParams();
  const params = rawParams as unknown as ProfileSeed & { id: string };
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const { data: currentMember } = useProfile(params);
  const ready = useAfterTransition();

  // Close any open avatar preview when navigating away or losing focus
  useFocusEffect(
    useCallback(() => {
      return () => {
        closeAvatarPreview();
      };
    }, [])
  );

  const { user } = useUserStore();
  const posts = useCommunityStore((s) => s.posts);
  const toggleFollowMember = useCommunityStore((s) => s.toggleFollowMember);
  const updateMemberProfile = useCommunityStore((s) => s.updateMemberProfile);
  const fetchUserProfile = useCommunityStore((s) => s.fetchUserProfile);
  const toggleLike = useCommunityStore((s) => s.toggleLike);
  const toggleBookmark = useCommunityStore((s) => s.toggleBookmark);
  const programs = useProgramsStore((s) => s.programs);
  const loadPrograms = useProgramsStore((s) => s.loadPrograms);

  const [tabIndex, setTabIndex] = useState(0);
  const [lightboxImage, setLightboxImage] = useState<any | null>(null);
  const [highlights, setHighlights] = useState<any[]>([]);
  const [ministries, setMinistries] = useState<any[]>([]);
  const [fetchedAuthorPosts, setFetchedAuthorPosts] = useState<CommunityPost[]>([]);
  const [fetchedLikedPosts, setFetchedLikedPosts] = useState<CommunityPost[]>([]);
  const [isLoadingPosts, setIsLoadingPosts] = useState(true);
  const [isLoadingLikes, setIsLoadingLikes] = useState(true);

  const cleanHandleLower = (currentMember.handle || "")
    .replace(/^@/, "")
    .toLowerCase();
  const cleanParamLower = (params.id || "")
    .replace(/^@/, "")
    .toLowerCase();
  const isOfficialAccount =
    currentMember.actorType === "official" ||
    cleanHandleLower === "fellow" ||
    cleanParamLower === "fellow" ||
    cleanParamLower === "user-fellowship" ||
    cleanParamLower === "4kilofellowship" ||
    cleanParamLower === "4kilo_fellowship" ||
    cleanParamLower === "aau4kilofellowship";

  const isOwnProfile = Boolean(
    !isOfficialAccount &&
      user?.id &&
      (currentMember.id === user.id ||
        (user.telegramUserName &&
          currentMember.handle.replace(/^@/, "").toLowerCase() ===
            user.telegramUserName.replace(/^@/, "").toLowerCase())),
  );

  useEffect(() => {
    const memberId = params.id;
    if (memberId) {
      loadPrograms().catch(() => {});

      const cleanParam = memberId.replace(/^@/, "").toLowerCase();
      const isActor =
        isActorIdOrHandle(cleanParam) ||
        isActorIdOrHandle(memberId) ||
        Boolean(currentMember.isActor) ||
        (params as any).isActor === "true" ||
        (params as any).actorType !== undefined;

      if (isActor) {
        // Fetch actor details
        socialApi
          .getActor(cleanParam)
          .then((actor) => {
            if (actor) {
              const member = actorToMemberProfile(actor);
              updateMemberProfile(member.id, member);
              updateMemberProfile(memberId, member);
              updateMemberProfile(cleanParam, member);
              updateMemberProfile(`@${cleanParam}`, member);
            }
          })
          .catch(() => {});

        setIsLoadingPosts(true);
        setIsLoadingLikes(true);

        // Fetch actor posts
        socialApi
          .getActorPosts(cleanParam)
          .then((feed) => {
            if (feed && Array.isArray(feed.items)) {
              const mapped = feed.items.map(apiPostToCommunityPost);
              setFetchedAuthorPosts(mapped);
              if (mapped.length > 0) {
                useCommunityStore.setState((state) => {
                  const map = new Map<string, CommunityPost>();
                  for (const p of state.posts) map.set(p.id, p);
                  for (const p of mapped) {
                    if (!map.has(p.id)) map.set(p.id, p);
                  }
                  return { posts: Array.from(map.values()) };
                });
              }
            }
            setIsLoadingPosts(false);
          })
          .catch(() => {
            socialApi
              .getUserPosts(cleanParam)
              .then((res) => {
                if (Array.isArray(res)) {
                  const mapped = res.map(apiPostToCommunityPost);
                  setFetchedAuthorPosts(mapped);
                }
              })
              .catch(() => {})
              .finally(() => setIsLoadingPosts(false));
          });
      } else {
        setIsLoadingPosts(true);
        setIsLoadingLikes(true);
        fetchUserProfile(memberId);

        socialApi
          .getUserPosts(memberId)
          .then((res) => {
            if (Array.isArray(res)) {
              const mapped = res.map(apiPostToCommunityPost);
              setFetchedAuthorPosts(mapped);
              if (mapped.length > 0) {
                useCommunityStore.setState((state) => {
                  const map = new Map<string, CommunityPost>();
                  for (const p of state.posts) map.set(p.id, p);
                  for (const p of mapped) {
                    if (!map.has(p.id)) map.set(p.id, p);
                  }
                  return { posts: Array.from(map.values()) };
                });
              }
            }
          })
          .catch(() => {})
          .finally(() => setIsLoadingPosts(false));
      }

      socialApi
        .getUserLikedPosts(memberId)
        .then((res) => {
          if (Array.isArray(res)) {
            const mapped = res.map(apiPostToCommunityPost);
            setFetchedLikedPosts(mapped);
            if (mapped.length > 0) {
              useCommunityStore.setState((state) => {
                const map = new Map<string, CommunityPost>();
                for (const p of state.posts) map.set(p.id, p);
                for (const p of mapped) {
                  if (!map.has(p.id)) map.set(p.id, p);
                }
                return { posts: Array.from(map.values()) };
              });
            }
          }
        })
        .catch(() => {})
        .finally(() => setIsLoadingLikes(false));

      socialApi
        .getUserHighlights(memberId)
        .then((res) => {
          if (Array.isArray(res) && res.length > 0) {
            setHighlights(
              res.map((h) => ({
                id: h.id,
                title: h.title,
                image:
                  typeof h.cover === "string"
                    ? h.cover
                    : h.cover?.urls?.md ||
                      h.image,
                quote: h.quote || h.title,
              })),
            );
          }
        })
        .catch(() => {});

      socialApi
        .getUserMinistries(memberId)
        .then((res) => {
          if (Array.isArray(res) && res.length > 0) {
            setMinistries(res);
          }
        })
        .catch(() => {});

      socialApi
        .getUserMutuals(memberId)
        .then((res) => {
          if (res && res.users && res.users.length > 0 && res.total > 0) {
            updateMemberProfile(memberId, {
              mutualFollowers: {
                names: res.users.map((u) => u.displayName || u.username),
                count: res.total,
                avatars: res.users
                  .map((u) =>
                    typeof u.avatar === "string"
                      ? u.avatar
                      : u.avatar?.urls?.sm || null,
                  )
                  .filter((avatar): avatar is string => Boolean(avatar)),
              },
            });
          }
        })
        .catch(() => {});
    }
  }, [params.id, fetchUserProfile, updateMemberProfile, currentMember.isActor]);

  // Scroll tracking for sticky header & dynamic status bar
  const scrollY = useRef(new Animated.Value(0)).current;
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const listenerId = scrollY.addListener(({ value }) => {
      const scrolled = value > 70;
      setIsScrolled((prev) => (prev !== scrolled ? scrolled : prev));
    });
    return () => {
      scrollY.removeListener(listenerId);
    };
  }, [scrollY]);

  // Interpolations for sticky header elements
  const headerBgOpacity = scrollY.interpolate({
    inputRange: [40, 90],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });


  // Graphite neutral ramp (unslop tokens) + single brand accent
  const bg = isDark ? "#141415" : "#fafafa";
  const cardBg = isDark ? "#19191b" : "#ffffff";
  const raisedBg = isDark ? "#232325" : "#f4f4f5";
  const textColor = isDark ? "#ededed" : "#171717";
  const secondaryColor = isDark ? "#a1a1a6" : "#525252";
  const mutedColor = isDark ? "#85858b" : "#737373";
  const borderColor = isDark
    ? "rgba(237, 237, 237, 0.08)"
    : "rgba(23, 23, 23, 0.08)";
  const accentText = isDark ? "#ff6719" : "#c2410c";
  const followBtnBg = isDark ? "#ededed" : "#171717";
  const followBtnText = isDark ? "#141415" : "#ffffff";
  const hasPhotoBanner = Boolean(!isOfficialAccount && currentMember.banner);

  const livePostMap = useMemo(() => {
    const map = new Map<string, CommunityPost>();
    for (const p of posts) map.set(p.id, p);
    return map;
  }, [posts]);

  const authorPosts = useMemo(() => {
    const merged = new Map<string, CommunityPost>();
    const targetId = (currentMember.id || "").toLowerCase();
    const targetHandle = (currentMember.handle || "").replace(/^@/, "").toLowerCase();

    for (const p of posts) {
      const pAuthorId = (p.authorId || "").toLowerCase();
      const pAuthorHandle = (p.authorHandle || "").replace(/^@/, "").toLowerCase();
      const pActorId = (
        (p as any).authorActorId ||
        (p as any).authorActor?.id ||
        ""
      ).toLowerCase();
      const pActorHandle = (
        (p as any).authorActor?.handle || ""
      ).replace(/^@/, "").toLowerCase();

      if (
        pAuthorId === targetId ||
        pAuthorHandle === targetHandle ||
        pActorId === targetId ||
        pActorHandle === targetHandle ||
        (targetHandle === "fellow" &&
          (pActorHandle === "fellow" ||
            pAuthorHandle === "fellow" ||
            pAuthorId === "user-fellowship" ||
            pAuthorId === "fellow"))
      ) {
        merged.set(p.id, p);
      }
    }
    for (const p of fetchedAuthorPosts) {
      const live = livePostMap.get(p.id);
      merged.set(p.id, live ? { ...p, ...live } : p);
    }
    return Array.from(merged.values());
  }, [posts, fetchedAuthorPosts, livePostMap, currentMember.id, currentMember.handle]);

  const mediaPosts = useMemo(() => {
    return authorPosts.filter((p) => !!p.image);
  }, [authorPosts]);

  const likedPosts = useMemo(() => {
    const merged = new Map<string, CommunityPost>();
    for (const p of fetchedLikedPosts) {
      const live = livePostMap.get(p.id);
      merged.set(p.id, live ? { ...p, ...live } : p);
    }
    if (isOwnProfile) {
      for (const p of posts) {
        if (p.isLiked) {
          merged.set(p.id, p);
        } else if (merged.has(p.id) && !p.isLiked) {
          merged.delete(p.id);
        }
      }
    }
    return Array.from(merged.values());
  }, [fetchedLikedPosts, livePostMap, isOwnProfile, posts]);

  const handleShareProfile = async () => {
    try {
      Haptics.selectionAsync().catch(() => {});
      await Share.share({
        message: `Connect with ${currentMember.fullName} (${currentMember.handle}) on 4 Kilo Christian Students Fellowship`,
      });
    } catch {}
  };

  const renderProfilePostRow = useCallback(
    (item: CommunityPost) => (
      <View key={item.id} style={[styles.postRow, { borderBottomColor: borderColor }]}>
        <ProfileLink
          user={{
            id: item.authorId || currentMember.id,
            name: item.authorName,
            username: item.authorHandle,
            avatarUrl: item.authorAvatar,
            team: item.authorTeam,
          }}
          size={40}
        />
        <View style={styles.postBody}>
          <ProfileLink
            user={{
              id: item.authorId || currentMember.id,
              name: item.authorName,
              username: item.authorHandle,
              avatarUrl: item.authorAvatar,
              team: item.authorTeam,
            }}
            showAvatar={false}
          >
            <View style={styles.postAuthorLine}>
              <Text numberOfLines={1} style={[styles.postAuthorName, { color: textColor }]}>
                {item.authorName}
              </Text>
              {item.isVerified && (
                <Ionicons
                  name="checkmark-circle"
                  size={14}
                  color={PRIMARY}
                  style={{ marginHorizontal: 2, flexShrink: 0 }}
                />
              )}
              <Text numberOfLines={1} style={[styles.postTime, { color: mutedColor, flexShrink: 1 }]}>
                {item.authorHandle ? ` ${item.authorHandle.startsWith("@") ? item.authorHandle : `@${item.authorHandle}`}` : ""} · {item.timestamp}
              </Text>
            </View>
          </ProfileLink>

          <TouchableOpacity
            activeOpacity={0.9}
            onPress={() => router.push(`/community/${item.id}` as any)}
          >
            <Text style={[styles.postContentText, { color: textColor }]}>
              {item.content}
            </Text>
          </TouchableOpacity>

          {item.image && (
            <TouchableOpacity
              activeOpacity={0.92}
              onPress={() =>
                setLightboxImage({
                  uri: item.image,
                  caption: item.content,
                  author: item.authorName,
                })
              }
              style={styles.postImageCard}
            >
              <ExpoImage
                source={typeof item.image === "string" ? { uri: item.image } : item.image}
                style={styles.postImage}
                contentFit="cover"
              />
            </TouchableOpacity>
          )}

          {/* Feed Actions Row (Reply, Like, Bookmark) */}
          <View style={styles.feedActionsRow}>
            <TouchableOpacity
              onPress={() => router.push(`/community/${item.id}` as any)}
              style={styles.feedActionBtn}
            >
              <Ionicons name="chatbubble-outline" size={16} color={mutedColor} />
              <Text style={[styles.feedActionCount, { color: mutedColor }]}>
                {item.repliesCount}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => toggleLike(item.id)}
              style={styles.feedActionBtn}
            >
              <Ionicons
                name={item.isLiked ? "heart" : "heart-outline"}
                size={17}
                color={item.isLiked ? "#f91880" : mutedColor}
              />
              <Text
                style={[
                  styles.feedActionCount,
                  { color: item.isLiked ? "#f91880" : mutedColor },
                ]}
              >
                {item.likesCount}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => toggleBookmark(item.id)}
              style={styles.feedActionBtn}
            >
              <Ionicons
                name={item.isBookmarked ? "bookmark" : "bookmark-outline"}
                size={17}
                color={item.isBookmarked ? PRIMARY : mutedColor}
              />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    ),
    [borderColor, currentMember.id, textColor, mutedColor, router, toggleLike, toggleBookmark],
  );

  const renderPostsTab = useCallback(() => {
    if (isLoadingPosts && authorPosts.length === 0) {
      return (
        <View style={{ paddingTop: 12 }}>
          <ProfileSkeleton variant="posts" isDark={isDark} />
        </View>
      );
    }

    if (authorPosts.length === 0) {
      return (
        <View style={styles.emptyWrap}>
          <Ionicons name="chatbubble-ellipses-outline" size={44} color={mutedColor} />
          <Text style={[styles.emptyTitle, { color: textColor }]}>No reflections yet</Text>
          <Text style={[styles.emptySubtitle, { color: mutedColor }]}>
            {`${currentMember.fullName} hasn't shared any fellowship reflections yet.`}
          </Text>
        </View>
      );
    }

    return <View>{authorPosts.map(renderProfilePostRow)}</View>;
  }, [isLoadingPosts, isDark, authorPosts, currentMember.fullName, textColor, mutedColor, renderProfilePostRow]);

  const renderMediaTab = useCallback(() => {
    if (mediaPosts.length === 0) {
      return (
        <View style={styles.emptyWrap}>
          <Ionicons name="images-outline" size={44} color={mutedColor} />
          <Text style={[styles.emptyTitle, { color: textColor }]}>No fellowship media</Text>
          <Text style={[styles.emptySubtitle, { color: mutedColor }]}>
            Photos and recordings shared in reflections will show up here.
          </Text>
        </View>
      );
    }

    const gridItemSize = (SCREEN_WIDTH - 36) / 3;

    return (
      <View style={styles.mediaGrid}>
        {mediaPosts.map((post) => (
          <TouchableOpacity
            key={post.id}
            activeOpacity={0.88}
            onPress={() =>
              setLightboxImage({
                uri: post.image,
                caption: post.content,
                author: post.authorName,
              })
            }
            style={[
              styles.gridItem,
              { width: gridItemSize, height: gridItemSize, backgroundColor: cardBg },
            ]}
          >
            <ExpoImage
              source={typeof post.image === "string" ? { uri: post.image } : post.image}
              style={styles.gridImage}
              contentFit="cover"
            />
            <View style={styles.gridOverlayBadge}>
              <Ionicons name="heart" size={11} color="#ffffff" />
              <Text style={styles.gridOverlayText}>{post.likesCount}</Text>
            </View>
          </TouchableOpacity>
        ))}
      </View>
    );
  }, [mediaPosts, cardBg, textColor, mutedColor]);

  const renderMinistryTab = useCallback(() => {
    if (ministries.length > 0) {
      return (
        <View style={styles.ministryContainer}>
          {ministries.map((m) => (
            <View
              key={m.id || m.name}
              style={[
                styles.ministryCard,
                { backgroundColor: cardBg, borderColor },
              ]}
            >
              <View style={styles.ministryHeaderRow}>
                <View style={styles.ministryIconWrap}>
                  <View
                    style={[
                      styles.ministryIconInner,
                      { backgroundColor: raisedBg, borderColor },
                    ]}
                  >
                    <Ionicons name="people-outline" size={18} color={secondaryColor} />
                  </View>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.ministryTitle, { color: textColor }]}>
                    {m.name}
                  </Text>
                  <Text style={[styles.ministrySub, { color: mutedColor }]}>
                    {m.role || "Active Fellowship Ministry"}
                  </Text>
                </View>
              </View>

              {m.badge && (
                <Text
                  style={[
                    styles.ministryDesc,
                    { color: accentText, fontWeight: "500", marginBottom: 8 },
                  ]}
                >
                  {m.badge}
                </Text>
              )}

              {/* Schedule items if present */}
              {m.schedule &&
                m.schedule.map((s: any, idx: number) => (
                  <View key={idx} style={styles.scheduleRow}>
                    <Ionicons
                      name="calendar-outline"
                      size={16}
                      color={mutedColor}
                    />
                    <Text style={[styles.scheduleText, { color: secondaryColor }]}>
                      {s.day} · {s.time} ({s.location})
                    </Text>
                  </View>
                ))}

              {/* Upcoming events if present */}
              {m.upcomingEvents &&
                m.upcomingEvents.map((ev: any) => (
                  <View key={ev.id} style={styles.scheduleRow}>
                    <Ionicons
                      name="calendar-outline"
                      size={16}
                      color={mutedColor}
                    />
                    <Text style={[styles.scheduleText, { color: secondaryColor }]}>
                      {ev.title} · {ev.date} ({ev.location})
                    </Text>
                  </View>
                ))}
            </View>
          ))}
        </View>
      );
    }

    return (
      <View style={styles.ministryContainer}>
        {/* Fellowship Team Card */}
        <View style={[styles.ministryCard, { backgroundColor: cardBg, borderColor }]}>
          <View style={styles.ministryHeaderRow}>
            <View style={styles.ministryIconWrap}>
              <View
                style={[
                  styles.ministryIconInner,
                  { backgroundColor: raisedBg, borderColor },
                ]}
              >
                <Ionicons name="people-outline" size={18} color={secondaryColor} />
              </View>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.ministryTitle, { color: textColor }]}>
                {currentMember.team || "Fellowship Ministry"}
              </Text>
              <Text style={[styles.ministrySub, { color: mutedColor }]}>
                Active Fellowship Ministry
              </Text>
            </View>
          </View>
          <Text style={[styles.ministryDesc, { color: secondaryColor }]}>
            Serving Christ faithfully at Addis Ababa University, ministering to university peers, participating in prayer meetings, and uplifting the body of believers.
          </Text>
        </View>

        {/* Schedule Card */}
        <View style={[styles.ministryCard, { backgroundColor: cardBg, borderColor }]}>
          <View style={styles.ministryHeaderRow}>
            <View style={styles.ministryIconWrap}>
              <View
                style={[
                  styles.ministryIconInner,
                  { backgroundColor: raisedBg, borderColor },
                ]}
              >
                <Ionicons name="time-outline" size={18} color={secondaryColor} />
              </View>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.ministryTitle, { color: textColor }]}>
                Weekly Fellowship Schedule
              </Text>
              <Text style={[styles.ministrySub, { color: mutedColor }]}>
                Campus Gathering Points
              </Text>
            </View>
          </View>
          {programs.length > 0 ? (
            programs.map((prog, idx) => (
              <View key={prog.id || idx} style={styles.scheduleRow}>
                <Ionicons
                  name={
                    prog.category?.toLowerCase().includes("worship")
                      ? "musical-notes-outline"
                      : "calendar-outline"
                  }
                  size={16}
                  color={mutedColor}
                />
                <Text style={[styles.scheduleText, { color: secondaryColor }]}>
                  {prog.title} · {prog.day} {prog.time ? `${prog.time}` : ""} {prog.location ? `(${prog.location})` : ""}
                </Text>
              </View>
            ))
          ) : (
            <Text style={[styles.scheduleText, { color: mutedColor, paddingVertical: 4 }]}>
              No campus gatherings scheduled at this time.
            </Text>
          )}
        </View>
      </View>
    );
  }, [ministries, cardBg, raisedBg, borderColor, accentText, currentMember.team, textColor, secondaryColor, mutedColor, programs]);

  const renderLikesTab = useCallback(() => {
    if (isLoadingLikes && likedPosts.length === 0) {
      return (
        <View style={{ paddingTop: 12 }}>
          <ProfileSkeleton variant="posts" isDark={isDark} />
        </View>
      );
    }

    if (likedPosts.length === 0) {
      return (
        <View style={styles.emptyWrap}>
          <Ionicons name="heart-dislike-outline" size={44} color={mutedColor} />
          <Text style={[styles.emptyTitle, { color: textColor }]}>No liked reflections</Text>
          <Text style={[styles.emptySubtitle, { color: mutedColor }]}>
            Reflections liked by this member will appear here.
          </Text>
        </View>
      );
    }

    return <View>{likedPosts.map(renderProfilePostRow)}</View>;
  }, [isLoadingLikes, isDark, likedPosts, textColor, mutedColor, renderProfilePostRow]);

  const renderScene = useCallback(
    ({ route }: { route: { key: string } }) => {
      switch (route.key) {
        case "posts":
          return renderPostsTab();
        case "media":
          return renderMediaTab();
        case "ministry":
          return renderMinistryTab();
        case "likes":
          return renderLikesTab();
        default:
          return null;
      }
    },
    [renderPostsTab, renderMediaTab, renderMinistryTab, renderLikesTab]
  );

  const renderTabBar = useCallback(
    (props: any) => (
      <TabBar
        {...props}
        indicatorStyle={{
          backgroundColor: PRIMARY,
          height: 2,
          borderRadius: 1,
        }}
        tabStyle={{
          paddingHorizontal: 2,
        }}
        style={{
          backgroundColor: bg,
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: borderColor,
          elevation: 0,
          shadowOpacity: 0,
        }}
        activeColor={textColor}
        inactiveColor={mutedColor}
        renderLabel={({ route, color }: { route: { title: string }; color: string }) => (
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.85}
            style={{
              color,
              fontSize: 12.5,
              fontWeight: "500",
              textAlign: "center",
            }}
          >
            {route.title}
          </Text>
        )}
        pressColor={isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)"}
      />
    ),
    [bg, borderColor, textColor, mutedColor, isDark]
  );

  return (
    <View style={[styles.screen, { backgroundColor: bg }]}>
      <StatusBar
        style={
          isScrolled
            ? isDark
              ? "light"
              : "dark"
            : isOfficialAccount
            ? "light"
            : !hasPhotoBanner && !isDark
            ? "dark"
            : "light"
        }
      />

      <Animated.ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: true }
        )}
        scrollEventThrottle={16}
      >
        {/* Hero Banner */}
        {isOfficialAccount ? (
          <View
            style={[
              styles.officialBannerWrap,
              {
                paddingTop: Math.max(insets.top, 12) + 44,
                paddingBottom: 48,
              },
            ]}
          >
            <View style={styles.officialBannerBody}>
              <Text style={styles.officialVerseText}>
                {OFFICIAL_BANNER_VERSE}
              </Text>
              <Text style={styles.officialVerseRef}>
                {OFFICIAL_BANNER_REFERENCE}
              </Text>
            </View>

            {/* Top Nav Controls (Light icons over Primary banner) */}
            <View style={[styles.navButtonsRow, { top: Math.max(insets.top, 12) }]}>
              <NativeBackButton variant="glass" size={40} />
              <View style={styles.topNavRightGroup}>
                <Pressable
                  onPress={handleShareProfile}
                  hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                  android_ripple={{
                    color: "rgba(255, 255, 255, 0.3)",
                    borderless: true,
                    radius: 20,
                  }}
                  style={({ pressed }) => [
                    styles.floatingNavBtn,
                    pressed && Platform.OS === "ios" && { opacity: 0.78 },
                  ]}
                  accessibilityLabel="Share Profile"
                >
                  <Ionicons name="share-social-outline" size={18} color="#ffffff" />
                </Pressable>
              </View>
            </View>
          </View>
        ) : (
          <View
            style={[
              styles.bannerWrap,
              {
                height: Math.max(insets.top, 12) + 116,
                backgroundColor: raisedBg,
                borderBottomWidth: hasPhotoBanner ? 0 : StyleSheet.hairlineWidth,
                borderBottomColor: borderColor,
              },
            ]}
          >
            {hasPhotoBanner && (
              <>
                <ExpoImage
                  source={
                    typeof currentMember.banner === "string"
                      ? { uri: currentMember.banner }
                      : currentMember.banner
                  }
                  style={styles.bannerImage}
                  contentFit="cover"
                />
                <View style={styles.bannerOverlay} />
              </>
            )}

            {/* Floating Navigation Controls over Banner (Back + Share) */}
            <View style={[styles.navButtonsRow, { top: Math.max(insets.top, 12) }]}>
              <NativeBackButton
                variant={hasPhotoBanner ? "glass" : "light"}
                size={40}
              />

              <View style={styles.topNavRightGroup}>
                <Pressable
                  onPress={handleShareProfile}
                  hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                  android_ripple={{
                    color: hasPhotoBanner
                      ? "rgba(255, 255, 255, 0.3)"
                      : isDark
                      ? "rgba(255, 255, 255, 0.16)"
                      : "rgba(0, 0, 0, 0.10)",
                    borderless: true,
                    radius: 20,
                  }}
                  style={({ pressed }) => [
                    hasPhotoBanner
                      ? styles.floatingNavBtn
                      : [
                          styles.scrolledNavBtn,
                          { backgroundColor: cardBg, borderColor },
                        ],
                    pressed && Platform.OS === "ios" && { opacity: 0.78 },
                  ]}
                  accessibilityLabel="Share Profile"
                >
                  <Ionicons
                    name="share-social-outline"
                    size={18}
                    color={hasPhotoBanner ? "#ffffff" : textColor}
                  />
                </Pressable>
              </View>
            </View>
          </View>
        )}

        {/* Profile Avatar & Inline Action Controls */}
        <View style={styles.profileActionRow}>
          <View
            style={[
              styles.avatarCutoutFrame,
              {
                backgroundColor: bg,
                borderColor: isOfficialAccount
                  ? "rgba(23, 23, 23, 0.10)"
                  : borderColor,
              },
            ]}
          >
            {isOfficialAccount ? (
              <View style={styles.officialAvatarWhiteWell}>
                <ExpoImage
                  source={OFFICIAL_LOGO}
                  style={styles.officialAvatarLogo}
                  contentFit="contain"
                />
              </View>
            ) : (
              <View style={[styles.avatarInnerWell, { backgroundColor: raisedBg }]}>
                <LongPressAvatar
                  size={76}
                  uri={typeof currentMember.avatar === "string" ? currentMember.avatar : undefined}
                  name={currentMember.fullName}
                >
                  {typeof currentMember.avatar !== "string" && currentMember.avatar ? (
                    <ExpoImage
                      source={currentMember.avatar}
                      style={{ width: 76, height: 76, borderRadius: 38 }}
                      contentFit="cover"
                    />
                  ) : null}
                </LongPressAvatar>
              </View>
            )}
          </View>

          {/* Action Row: Own Profile -> Edit Profile | Other -> Message + Follow */}
          <View style={styles.actionButtonsCol}>
            {isOwnProfile ? (
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => {
                  if (Platform.OS !== "web") {
                    try {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    } catch {}
                  }
                  router.push("/edit-profile" as any);
                }}
                style={[
                  styles.followPillBtn,
                  {
                    backgroundColor: cardBg,
                    borderColor,
                    borderWidth: 1,
                  },
                ]}
                accessibilityLabel="Edit Profile"
              >
                <Ionicons
                  name="create-outline"
                  size={16}
                  color={secondaryColor}
                  style={{ marginRight: 8 }}
                />
                <Text style={[styles.followPillText, { color: textColor }]}>
                  Edit Profile
                </Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => {
                  if (Platform.OS !== "web") {
                    try {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                    } catch {}
                  }
                  toggleFollowMember(currentMember.id, currentMember);
                }}
                style={[
                  styles.followPillBtn,
                  {
                    backgroundColor: currentMember.isFollowing
                      ? raisedBg
                      : followBtnBg,
                    borderColor: currentMember.isFollowing ? borderColor : "transparent",
                    borderWidth: currentMember.isFollowing ? 1 : 0,
                  },
                ]}
                accessibilityLabel={currentMember.isFollowing ? "Unfollow" : "Follow"}
              >
                <Ionicons
                  name={currentMember.isFollowing ? "checkmark" : "person-add-outline"}
                  size={16}
                  color={currentMember.isFollowing ? textColor : followBtnText}
                  style={{ marginRight: 6 }}
                />
                <Text
                  style={[
                    styles.followPillText,
                    { color: currentMember.isFollowing ? textColor : followBtnText },
                  ]}
                >
                  {currentMember.isFollowing ? "Following" : "Follow"}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Member Identity, Handles & Badges */}
        <View style={styles.memberInfoContainer}>
          <View style={styles.nameVerifiedRow}>
            <Text style={[styles.fullName, { color: textColor }]}>
              {isOfficialAccount ? "Fellow" : currentMember.fullName}
            </Text>
            {(currentMember.isVerified || isOfficialAccount) && (
              <Ionicons
                name="checkmark-circle"
                size={18}
                color={PRIMARY}
                style={{ marginLeft: 6 }}
              />
            )}
          </View>

          <Text style={[styles.handleText, { color: mutedColor }]}>
            {isOfficialAccount ? "@fellow" : currentMember.handle}
          </Text>

          {/* Bio */}
          {Boolean(currentMember.bio) && (
            <Text style={[styles.bioText, { color: secondaryColor }]}>
              {currentMember.bio}
            </Text>
          )}

          {/* Metadata Rows */}
          {(currentMember.location || currentMember.joinedDate) && (
            <View style={styles.metadataList}>
              {currentMember.location && (
                <View style={styles.metaRow}>
                  <Ionicons name="location-outline" size={16} color={mutedColor} />
                  <Text style={[styles.metaText, { color: mutedColor }]}>
                    {currentMember.location}
                  </Text>
                </View>
              )}

              {currentMember.joinedDate && (
                <View style={styles.metaRow}>
                  <Ionicons name="calendar-outline" size={16} color={mutedColor} />
                  <Text style={[styles.metaText, { color: mutedColor }]}>
                    Joined {currentMember.joinedDate}
                  </Text>
                </View>
              )}
            </View>
          )}

          {/* Stats Counters */}
          <View style={styles.statsRow}>
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => {
                if (Platform.OS !== "web") {
                  try {
                    Haptics.selectionAsync();
                  } catch {}
                }
                router.push({
                  pathname: "/community/user/connections",
                  params: {
                    id: currentMember.id,
                    initialTab: "following",
                    name: currentMember.fullName,
                  },
                } as any);
              }}
              style={styles.statItem}
            >
              <Text style={[styles.statBold, { color: textColor }]}>{currentMember.followingCount}</Text>
              <Text style={[styles.statLabel, { color: mutedColor }]}>Following</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => {
                if (Platform.OS !== "web") {
                  try {
                    Haptics.selectionAsync();
                  } catch {}
                }
                router.push({
                  pathname: "/community/user/connections",
                  params: {
                    id: currentMember.id,
                    initialTab: "followers",
                    name: currentMember.fullName,
                  },
                } as any);
              }}
              style={styles.statItem}
            >
              <Text style={[styles.statBold, { color: textColor }]}>{currentMember.followersCount}</Text>
              <Text style={[styles.statLabel, { color: mutedColor }]}>Followers</Text>
            </TouchableOpacity>

            <View style={styles.statItem}>
              <Text style={[styles.statBold, { color: textColor }]}>{authorPosts.length}</Text>
              <Text style={[styles.statLabel, { color: mutedColor }]}>Reflections</Text>
            </View>
          </View>

          {/* Mutual Fellowship Peers */}
          {currentMember.mutualFollowers &&
            currentMember.mutualFollowers.count > 0 &&
            currentMember.mutualFollowers.names.length > 0 && (
              <View style={[styles.mutualFollowersRow, { backgroundColor: raisedBg, borderColor }]}>
                <View style={styles.mutualAvatarsCluster}>
                  {currentMember.mutualFollowers.avatars.slice(0, 3).map((av, idx) => (
                    <ExpoImage
                      key={idx}
                      source={{ uri: av }}
                      style={[
                        styles.mutualMiniAvatar,
                        { marginLeft: idx === 0 ? 0 : -8, borderColor: bg },
                      ]}
                      contentFit="cover"
                    />
                  ))}
                </View>
                <Text style={[styles.mutualFollowersText, { color: mutedColor }]} numberOfLines={1}>
                  Followed by{" "}
                  <Text style={{ fontWeight: "500", color: textColor }}>
                    {currentMember.mutualFollowers.names.slice(0, 2).join(", ")}
                  </Text>
                  {currentMember.mutualFollowers.count > currentMember.mutualFollowers.names.slice(0, 2).length && (
                    <>
                      {" "}and{" "}
                      <Text style={{ fontWeight: "500", color: textColor }}>
                        {currentMember.mutualFollowers.count - currentMember.mutualFollowers.names.slice(0, 2).length} other fellowship peers
                      </Text>
                    </>
                  )}
                </Text>
              </View>
            )}

          {/* Highlights Carousel (only rendered when items exist) */}
          {highlights.length > 0 && (
            <View style={styles.highlightsContainer}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.highlightsScroll}
              >
                {highlights.map((item) => (
                  <TouchableOpacity
                    key={item.id}
                    activeOpacity={0.8}
                    onPress={() => {
                      if (Platform.OS !== "web") {
                        try {
                          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        } catch {}
                      }
                      setLightboxImage({
                        uri: item.image,
                        caption: `${item.title} · ${item.quote}`,
                        author: currentMember.fullName,
                      });
                    }}
                    style={styles.highlightItem}
                    accessibilityRole="button"
                    accessibilityLabel={item.title}
                  >
                    <View style={[styles.highlightRing, { borderColor }]}>
                      <ExpoImage
                        source={{ uri: item.image }}
                        style={styles.highlightImage}
                        contentFit="cover"
                        transition={150}
                        cachePolicy="memory-disk"
                      />
                    </View>
                    <Text style={[styles.highlightLabel, { color: secondaryColor }]} numberOfLines={1}>
                      {item.title}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}
        </View>

        {/* Tabs */}
        {ready ? (
          <TabView
            navigationState={{ index: tabIndex, routes: TAB_ROUTES }}
            renderScene={renderScene}
            onIndexChange={setTabIndex}
            initialLayout={{ width: SCREEN_WIDTH }}
            renderTabBar={renderTabBar}
            lazy
            lazyPreloadDistance={1}
            style={{ minHeight: Math.max(SCREEN_HEIGHT - insets.top - 80, 500) }}
          />
        ) : (
          <View style={{ paddingTop: 12 }}>
            <ProfileSkeleton variant="posts" isDark={isDark} />
          </View>
        )}
      </Animated.ScrollView>

      {/* Sticky Header Bar */}
      <Animated.View
        style={[
          styles.stickyHeaderBar,
          {
            paddingTop: insets.top,
            backgroundColor: bg,
            borderBottomColor: borderColor,
            opacity: headerBgOpacity,
          },
        ]}
        pointerEvents={isScrolled ? "auto" : "none"}
      >
        <View style={styles.stickyHeaderRow}>
          <NativeBackButton size={40} />

          <View style={styles.stickyHeaderCenter}>
            <Text style={[styles.stickyTitle, { color: textColor }]} numberOfLines={1}>
              {isOfficialAccount ? "Fellow" : currentMember.fullName}
            </Text>
            <Text style={[styles.stickySubtitle, { color: mutedColor }]} numberOfLines={1}>
              {isOfficialAccount
                ? "@fellow"
                : (currentMember as any).role || currentMember.team || currentMember.handle}
            </Text>
          </View>

          <Pressable
            onPress={handleShareProfile}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            android_ripple={{
              color: isDark ? "rgba(255, 255, 255, 0.2)" : "rgba(0, 0, 0, 0.12)",
              borderless: true,
              radius: 20,
            }}
            style={({ pressed }) => [
              styles.scrolledNavBtn,
              {
                backgroundColor: raisedBg,
                borderColor,
              },
              pressed && Platform.OS === "ios" && { opacity: 0.78 },
            ]}
            accessibilityLabel="Share Profile"
          >
            <Ionicons name="share-social-outline" size={18} color={textColor} />
          </Pressable>
        </View>
      </Animated.View>

      {/* Lightbox Modal (for post & highlight media) */}
      <ImageViewerModal
        visible={!!lightboxImage}
        imageUri={lightboxImage?.uri}
        caption={lightboxImage?.caption}
        authorName={lightboxImage?.author}
        onClose={() => setLightboxImage(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  officialBannerWrap: {
    width: SCREEN_WIDTH,
    backgroundColor: PRIMARY,
    position: "relative",
  },
  officialBannerBody: {
    paddingHorizontal: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  officialVerseText: {
    fontSize: 11.5,
    lineHeight: 17,
    fontWeight: "400",
    color: "#ffffff",
    textAlign: "center",
  },
  officialVerseRef: {
    fontSize: 11,
    lineHeight: 15,
    fontWeight: "500",
    color: "rgba(255, 255, 255, 0.88)",
    textAlign: "center",
    marginTop: 4,
  },
  bannerWrap: {
    width: SCREEN_WIDTH,
    height: 160,
    position: "relative",
  },
  bannerImage: {
    width: "100%",
    height: "100%",
  },
  bannerOverlay: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: "rgba(0, 0, 0, 0.24)",
  },
  navButtonsRow: {
    position: "absolute",
    left: 16,
    right: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    zIndex: 10,
  },
  topNavRightGroup: {
    flexDirection: "row",
    alignItems: "center",
  },
  floatingNavBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(0, 0, 0, 0.48)",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255, 255, 255, 0.24)",
    alignItems: "center",
    justifyContent: "center",
  },
  floatingNavBtnLight: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(23, 23, 23, 0.06)",
    alignItems: "center",
    justifyContent: "center",
  },
  stickyHeaderBar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 100,
    elevation: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  stickyHeaderRow: {
    height: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
  },
  stickyHeaderCenter: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  stickyTitle: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: "600",
    textAlign: "center",
  },
  stickySubtitle: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "400",
    textAlign: "center",
  },
  scrolledNavBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  profileActionRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    marginTop: -40,
  },
  avatarCutoutFrame: {
    width: 82,
    height: 82,
    borderRadius: 41,
    borderWidth: 3,
    padding: 0,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  officialAvatarWhiteWell: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: "#ffffff",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(23, 23, 23, 0.10)",
    padding: 8,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  officialAvatarLogo: {
    width: "100%",
    height: "100%",
  },
  avatarInnerWell: {
    width: 76,
    height: 76,
    borderRadius: 38,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  actionButtonsCol: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 4,
  },
  iconActionBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  followPillBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    height: 36,
    borderRadius: 18,
    paddingHorizontal: 16,
  },
  followPillText: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "600",
  },
  memberInfoContainer: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  nameVerifiedRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  fullName: {
    fontSize: 20,
    lineHeight: 28,
    fontWeight: "600",
  },
  handleText: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "400",
    marginTop: 2,
  },
  badgesWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 12,
  },
  infoBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
  },
  infoBadgeText: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "500",
  },
  bioText: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "400",
    marginTop: 12,
  },
  metadataList: {
    marginTop: 12,
    gap: 8,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  metaText: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "400",
  },
  statsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 20,
    marginTop: 12,
    paddingVertical: 4,
  },
  statItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  statBold: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
  statLabel: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "400",
  },
  mutualFollowersRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    marginTop: 12,
    gap: 8,
  },
  mutualAvatarsCluster: {
    flexDirection: "row",
    alignItems: "center",
  },
  mutualMiniAvatar: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
  },
  mutualFollowersText: {
    fontSize: 12,
    lineHeight: 16,
    flex: 1,
  },
  highlightsContainer: {
    marginTop: 16,
    marginBottom: 4,
  },
  highlightsScroll: {
    gap: 12,
    paddingVertical: 4,
  },
  highlightItem: {
    alignItems: "center",
    width: 64,
  },
  highlightRing: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: "hidden",
    marginBottom: 4,
  },
  highlightImage: {
    width: "100%",
    height: "100%",
  },
  highlightLabel: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "400",
    textAlign: "center",
  },
  postRow: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  postBody: {
    flex: 1,
  },
  postAuthorLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 4,
  },
  postAuthorName: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "600",
  },
  postTime: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "400",
  },
  postContentText: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "400",
    marginBottom: 8,
  },
  postImageCard: {
    width: "100%",
    height: 160,
    borderRadius: 12,
    overflow: "hidden",
    marginBottom: 8,
  },
  postImage: {
    width: "100%",
    height: "100%",
  },
  feedActionsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 4,
    paddingRight: 12,
  },
  feedActionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 4,
  },
  feedActionCount: {
    fontSize: 12,
    lineHeight: 16,
    fontVariant: ["tabular-nums"],
  },
  emptyWrap: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    paddingVertical: 48,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: "600",
  },
  emptySubtitle: {
    fontSize: 13,
    lineHeight: 18,
    textAlign: "center",
  },
  mediaGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingHorizontal: 12,
    paddingTop: 12,
    gap: 6,
  },
  gridItem: {
    borderRadius: 8,
    overflow: "hidden",
    position: "relative",
  },
  gridImage: {
    width: "100%",
    height: "100%",
  },
  gridOverlayBadge: {
    position: "absolute",
    bottom: 6,
    right: 6,
    backgroundColor: "rgba(0,0,0,0.6)",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    gap: 4,
  },
  gridOverlayText: {
    fontSize: 11,
    color: "#ffffff",
    fontWeight: "500",
    fontVariant: ["tabular-nums"],
  },
  ministryContainer: {
    padding: 16,
    gap: 12,
  },
  ministryCard: {
    padding: 16,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  ministryHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 8,
  },
  ministryIconWrap: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  ministryIconInner: {
    width: 36,
    height: 36,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  ministryTitle: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: "600",
  },
  ministrySub: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "400",
  },
  ministryDesc: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "400",
  },
  scheduleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 8,
  },
  scheduleText: {
    fontSize: 13,
    lineHeight: 18,
    flex: 1,
  },
});
