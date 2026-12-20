import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  Text,
  View,
  StyleSheet,
  AppState,
} from "react-native";
import { apiClient } from "@/services/api/apiClient";
import {
  customerOrders,
  Receipt,
} from "@/services/repositories/customerOrders";
import { useAppTheme } from "@/hooks/useAppTheme";
import { GeographicMapView } from "@/components/maps/GeographicMapView";
import {
  pulseLabel,
  trackingActive,
  coordinates,
} from "@/services/connectedStatus";

export function Pulse({ id }: { id: string }) {
  const { palette } = useAppTheme();
  const [message, setMessage] = useState("");
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setMessage("");
    apiClient
      .get("/restaurants/" + encodeURIComponent(id) + "/pulse", {
        signal: controller.signal,
        includeSessionHeader: false,
        validate: (data) => pulseLabel(data, id),
      })
      .then((value) => {
        if (!controller.signal.aborted) setMessage(value);
      })
      .catch(() => {
        if (!controller.signal.aborted) setMessage("Rating unavailable");
      });
    return () => controller.abort();
  }, [id, attempt]);
  return (
    <View
      style={[
        styles.panel,
        {
          backgroundColor: palette.surface.warmTint,
          borderColor: palette.border.subtle,
        },
      ]}
    >
      <Text style={[styles.title, { color: palette.text.primary }]}>Live-Pulse · Last 48 hours</Text>
      {message ? (
        <Text style={{ color: palette.text.secondary }}>{message}</Text>
      ) : (
        <ActivityIndicator color={palette.brand.primary} />
      )}
      <Pressable accessibilityRole="button" onPress={() => retry((x) => x + 1)}>
        <Text style={[styles.link, { color: palette.brand.primary }]}>Refresh rating</Text>
      </Pressable>
    </View>
  );
}

export function useOrderUpdates(
  order: Receipt | undefined,
  enabled: boolean,
  update: (next: Receipt) => void,
) {
  const [stale, setStale] = useState(false);
  const id = order?.order_id;
  const active = enabled && trackingActive(order);
  useEffect(() => {
    setStale(false);
    if (!active || !id) return;
    const orderId = id;
    let closed = false;
    let timer: ReturnType<typeof setTimeout>;
    let socket: WebSocket | undefined;
    let revision = 0;
    let connecting = false;
    async function connect() {
      if (closed || connecting || (socket && socket.readyState !== WebSocket.CLOSED)) return;
      connecting = true;
      try {
        socket = await customerOrders.watch(orderId, (next) => {
          if (!closed && AppState.currentState !== "background") {
            revision++;
            update(next);
            setStale(false);
          }
        });
        if (closed) socket.close();
      } catch {
        /* Polling remains available. */
      } finally {
        connecting = false;
      }
    }
    void connect();
    async function poll() {
      if (closed) return;
      if (AppState.currentState !== "background") {
        try {
          if (!socket || socket.readyState === WebSocket.CLOSED) void connect();
          const before = revision;
          const next = await customerOrders.detail(orderId);
          if (closed) return;
          if (next.order_id !== id) throw Error();
          if (before === revision) update(next);
          setStale(false);
          if (!trackingActive(next)) return;
        } catch {
          if (!closed) setStale(true);
        }
      }
      if (!closed) timer = setTimeout(poll, 6000);
    }
    timer = setTimeout(poll, 6000);
    return () => {
      closed = true;
      socket?.close();
      clearTimeout(timer);
    };
  }, [active, id, update]);
  return stale;
}

export const TrackingMap = React.memo(function TrackingMap({
  order,
}: {
  order: Receipt;
}) {
  const { isDark } = useAppTheme();
  const [key, reset] = useState(0);
  const [failed, fail] = useState(false);
  const points = coordinates(order);
  const rider =
    order.rider && coordinates({ pickup: order.rider, drop: order.drop })?.[0];
  if (points && rider) points.push(rider);
  return (
    <View style={styles.panel}>
      <Text style={styles.title}>Delivery tracking</Text>
      <Text>
        {order.restaurant} → {order.location}
      </Text>
      {points && !failed ? (
        <GeographicMapView
          key={key}
          darkMode={isDark}
          interactive
          onMapError={() => fail(true)}
          center={points[0]}
          fitCoordinates={points}
          markers={points.map((coordinate, i) => ({
            id: String(i),
            coordinate,
            kind: i === 2 ? "rider" : i ? "customer" : "restaurant",
            title:
              i === 2
                ? "Simulated rider"
                : i
                  ? order.location
                  : order.restaurant,
          }))}
          style={{ height: 260, width: "100%" }}
        />
      ) : (
        <Text>Map unavailable. Pickup and drop-off are shown above.</Text>
      )}
      <Text>
        {rider
          ? "Simulated rider position"
          : "Rider position appears during delivery."}{" "}
        Road geometry unavailable.
      </Text>
      {points && (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            fail(false);
            reset((n) => n + 1);
          }}
        >
          <Text style={styles.link}>
            {failed ? "Retry map" : "Fit both stops"}
          </Text>
        </Pressable>
      )}
    </View>
  );
});
const styles = StyleSheet.create({
  panel: { backgroundColor: "#fff", padding: 16, gap: 10, borderRadius: 18 },
  link: { fontWeight: "700", color: "#b4380b", paddingVertical: 6 },
  title: { fontWeight: "700", fontSize: 17 },
});
