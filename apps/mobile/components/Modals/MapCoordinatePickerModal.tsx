import { PRIMARY } from "@/constants";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  WebView,
  type WebViewMessageEvent,
  type WebViewProps,
} from "react-native-webview";

const TypedWebView = WebView as unknown as React.ComponentType<
  WebViewProps & { ref?: React.Ref<WebView<Record<string, never>>> }
>;

export interface MapCoordinate {
  lat: number;
  lng: number;
}

export interface MapCoordinatePickerModalProps {
  visible: boolean;
  initialCoordinates: MapCoordinate;
  onSelect: (coords: MapCoordinate) => void;
  onClose: () => void;
  isDark?: boolean;
  title?: string;
}

const CAMPUS_PRESETS: Array<{ name: string; lat: number; lng: number }> = [
  { name: "4 Kilo Campus", lat: 9.0358, lng: 38.7619 },
  { name: "Hibret Amba", lat: 9.038952, lng: 38.758315 },
  { name: "Anglican Church", lat: 9.033291, lng: 38.76878 },
  { name: "Amanuel Church", lat: 9.030377, lng: 38.77197 },
  { name: "6 Kilo Church", lat: 9.040463, lng: 38.75974 },
];

export function MapCoordinatePickerModal({
  visible,
  initialCoordinates,
  onSelect,
  onClose,
  isDark = false,
  title = "Pick Location on Map",
}: MapCoordinatePickerModalProps) {
  const insets = useSafeAreaInsets();
  const webViewRef = useRef<WebView<Record<string, never>>>(null);

  const safeInitialLat = Number.isFinite(initialCoordinates?.lat)
    ? initialCoordinates.lat
    : 9.0358;
  const safeInitialLng = Number.isFinite(initialCoordinates?.lng)
    ? initialCoordinates.lng
    : 38.7619;

  const [selected, setSelected] = useState<MapCoordinate>({
    lat: safeInitialLat,
    lng: safeInitialLng,
  });
  const [mapReady, setMapReady] = useState(false);

  useEffect(() => {
    if (visible) {
      setSelected({ lat: safeInitialLat, lng: safeInitialLng });
      setMapReady(false);
    }
  }, [visible, safeInitialLat, safeInitialLng]);

  const html = useMemo(() => {
    const tileUrl = isDark
      ? "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
      : "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";

    return `<!DOCTYPE html>
<html>
  <head>
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
    <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
    <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
    <style>
      html, body, #map {
        margin: 0;
        padding: 0;
        width: 100%;
        height: 100%;
        background: ${isDark ? "#0f0f11" : "#f1f5f9"};
      }
      .custom-pin {
        width: 28px;
        height: 28px;
        border-radius: 50% 50% 50% 0;
        background: #ff6719;
        border: 3px solid #ffffff;
        transform: rotate(-45deg);
        box-shadow: 0 3px 10px rgba(0, 0, 0, 0.35);
      }
    </style>
  </head>
  <body>
    <div id="map"></div>
    <script>
      var startLat = ${safeInitialLat};
      var startLng = ${safeInitialLng};
      var map = L.map("map", { zoomControl: true }).setView([startLat, startLng], 16);

      L.tileLayer("${tileUrl}", {
        maxZoom: 19,
        attribution: "&copy; OpenStreetMap"
      }).addTo(map);

      var pinIcon = L.divIcon({
        className: "",
        html: '<div class="custom-pin"></div>',
        iconSize: [28, 28],
        iconAnchor: [14, 28]
      });

      var marker = L.marker([startLat, startLng], {
        draggable: true,
        icon: pinIcon
      }).addTo(map);

      function emitCoords(latlng) {
        if (window.ReactNativeWebView) {
          window.ReactNativeWebView.postMessage(
            JSON.stringify({ type: "coords", lat: latlng.lat, lng: latlng.lng })
          );
        }
      }

      map.on("click", function(e) {
        marker.setLatLng(e.latlng);
        emitCoords(e.latlng);
      });

      marker.on("dragend", function() {
        emitCoords(marker.getLatLng());
      });

      window.moveToCoords = function(lat, lng) {
        var next = L.latLng(lat, lng);
        marker.setLatLng(next);
        map.setView(next, 16, { animate: true });
      };

      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: "ready" }));
      }
    </script>
  </body>
</html>`;
  }, [isDark, safeInitialLat, safeInitialLng]);

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(event.nativeEvent.data);
      if (msg.type === "ready") {
        setMapReady(true);
      } else if (
        msg.type === "coords" &&
        typeof msg.lat === "number" &&
        typeof msg.lng === "number"
      ) {
        Haptics.selectionAsync().catch(() => {});
        setSelected({
          lat: Number(msg.lat.toFixed(6)),
          lng: Number(msg.lng.toFixed(6)),
        });
      }
    } catch {
      // Ignore malformed webview messages
    }
  };

  const jumpToPreset = (lat: number, lng: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setSelected({ lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) });
    webViewRef.current?.injectJavaScript(
      `window.moveToCoords && window.moveToCoords(${lat}, ${lng}); true;`,
    );
  };

  const bg = isDark ? "#0a0a0c" : "#ffffff";
  const border = isDark ? "#27272a" : "#e2e8f0";
  const textColor = isDark ? "#ffffff" : "#0f172a";
  const subTextColor = isDark ? "#a1a1aa" : "#64748b";

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={[styles.container, { backgroundColor: bg }]}>
        {/* Header */}
        <View
          style={[
            styles.header,
            {
              paddingTop: Math.max(insets.top + 10, 20),
              borderBottomColor: border,
              backgroundColor: bg,
            },
          ]}
        >
          <Pressable
            onPress={onClose}
            hitSlop={10}
            style={[
              styles.iconBtn,
              { backgroundColor: isDark ? "#18181b" : "#f1f5f9" },
            ]}
          >
            <Ionicons name="close" size={20} color={textColor} />
          </Pressable>

          <View style={styles.headerCenter}>
            <Text style={[styles.headerTitle, { color: textColor }]}>
              {title}
            </Text>
            <Text style={[styles.headerSubtitle, { color: subTextColor }]}>
              Tap map or drag pin to place marker
            </Text>
          </View>

          <View style={{ width: 38 }} />
        </View>

        {/* Campus Presets */}
        <View
          style={[
            styles.presetsBar,
            { borderBottomColor: border, backgroundColor: bg },
          ]}
        >
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.presetsContent}
          >
            {CAMPUS_PRESETS.map((preset) => {
              const active =
                Math.abs(selected.lat - preset.lat) < 0.0002 &&
                Math.abs(selected.lng - preset.lng) < 0.0002;
              return (
                <Pressable
                  key={preset.name}
                  onPress={() => jumpToPreset(preset.lat, preset.lng)}
                  style={[
                    styles.presetChip,
                    {
                      backgroundColor: active
                        ? PRIMARY
                        : isDark
                          ? "#18181b"
                          : "#f8fafc",
                      borderColor: active ? PRIMARY : border,
                    },
                  ]}
                >
                  <Ionicons
                    name="location"
                    size={13}
                    color={active ? "#ffffff" : PRIMARY}
                  />
                  <Text
                    style={[
                      styles.presetChipText,
                      { color: active ? "#ffffff" : textColor },
                    ]}
                  >
                    {preset.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Interactive Leaflet Map */}
        <View style={styles.mapWrap}>
          <TypedWebView
            ref={webViewRef}
            source={{ html }}
            onMessage={handleMessage}
            javaScriptEnabled
            domStorageEnabled
            originWhitelist={["*"]}
            style={styles.webview}
          />
          {!mapReady && (
            <View
              style={[
                styles.loadingOverlay,
                { backgroundColor: isDark ? "#0f0f11" : "#f8fafc" },
              ]}
            >
              <ActivityIndicator size="large" color={PRIMARY} />
              <Text style={[styles.loadingText, { color: subTextColor }]}>
                Loading interactive map...
              </Text>
            </View>
          )}
        </View>

        {/* Footer with Selected Coordinates & Confirm */}
        <View
          style={[
            styles.footer,
            {
              paddingBottom: Math.max(insets.bottom + 12, 20),
              borderTopColor: border,
              backgroundColor: bg,
            },
          ]}
        >
          <View
            style={[
              styles.coordsBadge,
              {
                backgroundColor: isDark ? "#18181b" : "#f8fafc",
                borderColor: border,
              },
            ]}
          >
            <Ionicons name="navigate" size={16} color={PRIMARY} />
            <Text style={[styles.coordsText, { color: textColor }]}>
              {selected.lat.toFixed(6)}, {selected.lng.toFixed(6)}
            </Text>
          </View>

          <Pressable
            onPress={() => {
              Haptics.notificationAsync(
                Haptics.NotificationFeedbackType.Success,
              ).catch(() => {});
              onSelect(selected);
              onClose();
            }}
            android_ripple={{
              color: "rgba(255, 255, 255, 0.25)",
              borderless: false,
              foreground: true,
            }}
            style={({ pressed }) => [
              styles.confirmBtn,
              pressed && Platform.OS === "ios" && { opacity: 0.85 },
            ]}
          >
            <Ionicons name="checkmark-circle" size={20} color="#ffffff" />
            <Text style={styles.confirmBtnText}>Use This Location</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
  },
  headerCenter: {
    flex: 1,
    alignItems: "center",
    paddingHorizontal: 8,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: "700",
  },
  headerSubtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  presetsBar: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  presetsContent: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
  },
  presetChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 9999,
    borderWidth: 1,
  },
  presetChipText: {
    fontSize: 12.5,
    fontWeight: "600",
  },
  mapWrap: {
    flex: 1,
    position: "relative",
  },
  webview: {
    flex: 1,
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  loadingText: {
    fontSize: 13,
    fontWeight: "500",
  },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  coordsBadge: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
  },
  coordsText: {
    fontSize: 13.5,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
  confirmBtn: {
    width: "100%",
    height: 52,
    borderRadius: 9999,
    backgroundColor: PRIMARY,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    overflow: "hidden",
  },
  confirmBtnText: {
    color: "#ffffff",
    fontSize: 15.5,
    fontWeight: "700",
  },
});
