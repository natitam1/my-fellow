import { AuthProvider } from "@/context/AuthContext";
import { useTheme, ThemeProvider } from "@/context/ThemeContext";
import {
  queryClient,
  setupReactQueryAppStateListener,
} from "@/queries/queryClient";
import { useAppStore } from "@/stores/app.store";
import {
  Poppins_400Regular,
  Poppins_500Medium,
  Poppins_600SemiBold,
  Poppins_700Bold,
  Poppins_900Black,
} from "@expo-google-fonts/poppins";
import { Ionicons } from "@expo/vector-icons";
import { QueryClientProvider } from "@tanstack/react-query";
import { setAudioModeAsync } from "expo-audio";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import React, { useEffect, useState } from "react";
import { Platform, Text, TouchableOpacity, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import Toast from "react-native-toast-message";
import { AvatarPreviewHost } from "@/components/avatar-preview";
import { NativeConfirmationProvider } from "@/components/NativeConfirmationDialog";
import { NativeDialogProvider } from "@/context/native-dialog-context";
import { useOTAUpdates } from "@/hooks/useOTAUpdates";
import { useNotificationObserver } from "@/notifications";
import "./global.css";

export function ErrorBoundary({ error, retry }: { error: Error; retry: () => void }) {
  const friendlyMessage = __DEV__
    ? error.message || "An unexpected error occurred."
    : "We ran into an unexpected issue. Please try again.";

  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24, backgroundColor: "#09090b" }}>
      <Text style={{ color: "#ffffff", fontSize: 18, fontWeight: "bold", marginBottom: 8 }}>
        Something went wrong
      </Text>
      <Text style={{ color: "#a1a1aa", fontSize: 14, textAlign: "center", marginBottom: 20 }}>
        {friendlyMessage}
      </Text>
      <TouchableOpacity
        onPress={retry}
        accessibilityRole="button"
        accessibilityLabel="Try again"
        accessibilityHint="Retries loading the screen"
        style={{ backgroundColor: "#ff6719", paddingHorizontal: 20, paddingVertical: 12, borderRadius: 9999 }}
      >
        <Text style={{ color: "#ffffff", fontWeight: "bold" }}>Try Again</Text>
      </TouchableOpacity>
    </View>
  );
}

SplashScreen.preventAutoHideAsync();

const renderCustomToast = (
  props: any,
  type: "success" | "error" | "warning" | "info"
) => {
  const iconMap = {
    success: { icon: "checkmark-circle" as const, color: "#22c55e" },
    error: { icon: "close-circle" as const, color: "#ef4444" },
    warning: { icon: "alert-circle" as const, color: "#f59e0b" },
    info: { icon: "information-circle" as const, color: "#38bdf8" },
  };

  const { icon, color } = iconMap[type];

  return (
    <View
      style={{
        backgroundColor: "rgba(24, 24, 27, 0.94)",
        borderColor: "rgba(255, 255, 255, 0.1)",
        borderWidth: 1,
        borderRadius: 999,
        paddingHorizontal: 16,
        paddingVertical: 10,
        maxWidth: "88%",
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.16,
        shadowRadius: 12,
        elevation: 6,
      }}
    >
      <Ionicons name={icon} size={18} color={color} />
      <View style={{ flexShrink: 1 }}>
        <Text
          numberOfLines={1}
          style={{
            color: "#ffffff",
            fontSize: 13.5,
            fontWeight: "600",
            letterSpacing: -0.1,
          }}
        >
          {props.text1}
        </Text>
        {props.text2 ? (
          <Text
            numberOfLines={1}
            style={{
              color: "#a1a1aa",
              fontSize: 12,
              fontWeight: "400",
              marginTop: 1,
            }}
          >
            {props.text2}
          </Text>
        ) : null}
      </View>
    </View>
  );
};

function RootNavigator() {
  const { theme } = useTheme();
  const isDark = theme === "dark";

  useNotificationObserver();
  useOTAUpdates(true);

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: "simple_push",
        gestureEnabled: true,
        contentStyle: { backgroundColor: isDark ? "#1A1A1B" : "#ffffff" },
      }}
    >
      <Stack.Screen name="index" options={{ title: "Splash" }} />
      <Stack.Screen
        name="onboarding"
        options={{ title: "Onboarding", animation: "fade" }}
      />
      <Stack.Screen name="(tabs)" options={{ title: "Home" }} />
      <Stack.Screen name="(auth)" options={{ title: "Auth" }} />
      <Stack.Screen name="events/[id]" options={{ title: "Events" }} />
      <Stack.Screen
        name="community/user/[id]"
        options={{
          headerShown: false,
          animation: "default",
        }}
      />
      <Stack.Screen
        name="community/user/connections"
        options={{
          headerShown: false,
          animation: "default",
        }}
      />
      <Stack.Screen
        name="community/compose"
        options={{ presentation: "modal", headerShown: false }}
      />
      <Stack.Screen
        name="community/[id]"
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="videos/index"
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="videos/manage"
        options={{ headerShown: false }}
      />
      <Stack.Screen name="events/manage" options={{ title: "Manage Event", headerShown: false }} />
      <Stack.Screen name="events/ai-poster" options={{ title: "AI Poster", headerShown: false }} />
      <Stack.Screen name="programs/manage" options={{ title: "Manage Program", headerShown: false }} />
      <Stack.Screen name="locations/manage" options={{ title: "Manage Location", headerShown: false }} />
      <Stack.Screen name="leaders/manage" options={{ title: "Manage Leader", headerShown: false }} />
      <Stack.Screen name="teams/manage" options={{ title: "Manage Team", headerShown: false }} />
      <Stack.Screen name="marketplace/manage" options={{ title: "Manage Product", headerShown: false }} />
      <Stack.Screen name="devotion/manage" options={{ title: "Manage Devotion", headerShown: false }} />
      <Stack.Screen name="teams/index" options={{ title: "Teams" }} />
      <Stack.Screen name="teams/[id]" options={{ title: "Teams" }} />
      <Stack.Screen name="devotion/[id]" options={{ title: "Devotions" }} />
      <Stack.Screen name="leaders" options={{ title: "Leaders" }} />
      <Stack.Screen name="locations" options={{ title: "Locations" }} />
      <Stack.Screen name="programs" options={{ title: "Programs" }} />
      <Stack.Screen name="settings" options={{ title: "Settings" }} />
      <Stack.Screen name="reminders/index" options={{ title: "Alerts" }} />
      <Stack.Screen
        name="reminders/manage"
        options={{ title: "Manage Alert" }}
      />
      <Stack.Screen name="about" options={{ title: "About" }} />
      <Stack.Screen name="help" options={{ title: "Help & Support" }} />
      <Stack.Screen
        name="notifications"
        options={{ title: "Notifications" }}
      />
      <Stack.Screen
        name="marketplace/index"
        options={{ title: "Fellowship Store" }}
      />
      <Stack.Screen
        name="marketplace/[id]"
        options={{ title: "Product Details" }}
      />
      <Stack.Screen
        name="marketplace/orders"
        options={{ title: "My Orders" }}
      />
      <Stack.Screen name="givings" options={{ title: "My Givings" }} />
      <Stack.Screen
        name="change-password"
        options={{
          title: "Change Password",
          presentation: "modal",
          animation: "slide_from_bottom",
        }}
      />
      <Stack.Screen
        name="edit-profile"
        options={{
          title: "Edit Profile",
          presentation: "modal",
          animation: "slide_from_bottom",
        }}
      />
      <Stack.Screen
        name="update-phone"
        options={{
          title: "Update Phone",
          presentation: "modal",
          animation: "slide_from_bottom",
        }}
      />
    </Stack>
  );
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    ...Ionicons.font,
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
    Poppins_900Black,
  });
  const [hasHydrated, setHasHydrated] = useState(
    useAppStore.persist.hasHydrated(),
  );

  useEffect(() => {
    if (error) {
      console.warn("[font-loader] Non-fatal font preload notice:", error.message || error);
    }
  }, [error]);

  useEffect(() => {
    setupReactQueryAppStateListener();
    setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: true,
      interruptionMode: "doNotMix",
    }).catch((err) => console.warn("[Audio] Global setAudioModeAsync notice:", err));
  }, []);

  useEffect(() => {
    const unsubscribe = useAppStore.persist.onFinishHydration(() => {
      setHasHydrated(true);
    });

    if (useAppStore.persist.hasHydrated()) {
      setHasHydrated(true);
    }

    return unsubscribe;
  }, []);

  useEffect(() => {
    if ((loaded || error) && hasHydrated) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [hasHydrated, loaded, error]);

  if ((!loaded && !error) || !hasHydrated) {
    return null;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <ThemeProvider>
            <NativeDialogProvider>
              <NativeConfirmationProvider>
                <RootNavigator />
                <AvatarPreviewHost />
                <Toast
                  position="bottom"
                  bottomOffset={40}
                  config={{
                    success: (props: any) => renderCustomToast(props, "success"),
                    error: (props: any) => renderCustomToast(props, "error"),
                    warning: (props: any) => renderCustomToast(props, "warning"),
                    info: (props: any) => renderCustomToast(props, "info"),
                  }}
                />
              </NativeConfirmationProvider>
            </NativeDialogProvider>
          </ThemeProvider>
        </AuthProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}
