import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';

import { AnimatedPressable, AppText } from '@/components/common';
import { useAppTheme } from '@/hooks';
import { iconSizes, radius, spacing } from '@/theme';

import { GoogleMapViewProps } from './mapTypes';

function buildMapLibreHtml(
  center: { latitude: number; longitude: number },
  zoom: number,
  markers: NonNullable<GoogleMapViewProps['markers']>,
  polylines: NonNullable<GoogleMapViewProps['polylines']>,
  fitCoordinates: GoogleMapViewProps['fitCoordinates'],
  darkMode: boolean,
): string {
  const payload = JSON.stringify({
    center,
    zoom,
    markers,
    polylines,
    fitCoordinates: fitCoordinates ?? null,
    darkMode,
  });

  return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link href="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css" rel="stylesheet" />
  <script src="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js"></script>
  <style>
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; }
    .dark-filter canvas { filter: invert(90%) hue-rotate(180deg) brightness(0.95) contrast(0.9); }
  </style>
</head>
<body class="${darkMode ? 'dark-filter' : ''}">
  <div id="map"></div>
  <script>
    (function() {
      var data = ${payload};
      if (typeof maplibregl === 'undefined') {
        window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'error', message: 'MapLibre script failed to load' }));
        return;
      }
      var map = new maplibregl.Map({
        container: 'map',
        style: 'https://tiles.openfreemap.org/styles/liberty',
        center: [data.center.longitude, data.center.latitude],
        zoom: data.zoom || 14,
        attributionControl: false
      });
      map.on('error', function(e) {
        if (e && e.error && window.ReactNativeWebView) {
          window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'error', message: e.error.message || 'Tile error' }));
        }
      });
      map.on('load', function() {
        (data.polylines || []).forEach(function(pl, idx) {
          if (!pl.coordinates || pl.coordinates.length < 2) return;
          var sid = 'src-' + idx;
          map.addSource(sid, {
            type: 'geojson',
            data: {
              type: 'Feature',
              geometry: {
                type: 'LineString',
                coordinates: pl.coordinates.map(function(c) { return [c.longitude, c.latitude]; })
              }
            }
          });
          map.addLayer({
            id: 'lyr-' + idx,
            type: 'line',
            source: sid,
            layout: { 'line-join': 'round', 'line-cap': 'round' },
            paint: { 'line-color': pl.strokeColor, 'line-width': pl.strokeWidth || 5 }
          });
        });
        (data.markers || []).forEach(function(mk) {
          var el = document.createElement('div');
          if (mk.kind === 'rider') {
            el.style.cssText = 'width:32px;height:32px;border-radius:16px;background:#FC8019;border:2px solid #fff;display:flex;align-items:center;justify-content:center;font-size:15px;';
            el.style.transform = 'rotate(' + Math.round(mk.headingDeg || 0) + 'deg)';
            el.textContent = '🛵';
          } else if (mk.kind === 'restaurant') {
            el.style.cssText = 'padding:3px 7px;border-radius:12px;background:#FC8019;border:2px solid #fff;color:#fff;font-size:11px;font-weight:700;';
            el.textContent = 'Pickup';
          } else if (mk.kind === 'customer') {
            el.style.cssText = 'padding:3px 7px;border-radius:12px;background:#1BA672;border:2px solid #fff;color:#fff;font-size:11px;font-weight:700;';
            el.textContent = 'Drop';
          } else {
            el.style.cssText = 'width:12px;height:12px;border-radius:6px;background:#686B78;border:2px solid #fff;';
          }
          new maplibregl.Marker({ element: el }).setLngLat([mk.coordinate.longitude, mk.coordinate.latitude]).addTo(map);
        });
        if (data.fitCoordinates && data.fitCoordinates.length >= 2) {
          var b = new maplibregl.LngLatBounds();
          data.fitCoordinates.forEach(function(c) { b.extend([c.longitude, c.latitude]); });
          map.fitBounds(b, { padding: 44, duration: 300 });
        }
      });
    })();
  </script>
</body>
</html>`;
}

export function GeographicMapView({
  center,
  zoom = 14,
  markers = [],
  polylines = [],
  fitCoordinates,
  darkMode,
  onMapError,
  onRetry,
  style,
  testID = 'geographic-map-view',
}: GoogleMapViewProps) {
  const { palette, isDark } = useAppTheme();
  const useDark = darkMode ?? isDark;
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const html = useMemo(
    () => buildMapLibreHtml(center, zoom, markers, polylines, fitCoordinates, useDark),
    [center, zoom, markers, polylines, fitCoordinates, useDark],
  );

  if (loadError) {
    return (
      <View
        testID={testID}
        style={[
          styles.errorBox,
          { backgroundColor: palette.surface.card, borderColor: palette.border.subtle },
          style,
        ]}
      >
        <Ionicons name="cloud-offline-outline" size={iconSizes.xl} color={palette.brand.primary} />
        <AppText variant="subtitle" color={palette.text.primary} align="center">
          OpenFreeMap Unavailable
        </AppText>
        <AppText variant="caption" color={palette.text.secondary} align="center">
          {loadError}
        </AppText>
        <AnimatedPressable
          onPress={() => {
            setLoadError(null);
            setAttempt((a) => a + 1);
            onRetry?.();
          }}
          testID="geo-map-retry"
          accessibilityRole="button"
          style={[
            styles.retryBtn,
            { backgroundColor: palette.surface.interactive, borderColor: palette.border.subtle },
          ]}
        >
          <AppText variant="captionBold" color={palette.brand.primary}>
            Retry
          </AppText>
        </AnimatedPressable>
      </View>
    );
  }

  return (
    <View testID={testID} style={[styles.container, style]}>
      <WebView
        key={attempt}
        source={{ html }}
        style={styles.webview}
        originWhitelist={['*']}
        javaScriptEnabled
        domStorageEnabled
        onError={() => {
          const msg = 'Offline or WebView map error.';
          setLoadError(msg);
          onMapError?.(msg);
        }}
        onMessage={(ev) => {
          try {
            const parsed = JSON.parse(ev.nativeEvent.data) as { type?: string; message?: string };
            if (parsed.type === 'error' && parsed.message) {
              setLoadError(parsed.message);
              onMapError?.(parsed.message);
            }
          } catch {
            // ignore non-JSON messages
          }
        }}
      />
      <View
        pointerEvents="none"
        style={[
          styles.attributionPill,
          {
            backgroundColor: palette.surface.card + 'D9',
            borderColor: palette.border.subtle,
          },
        ]}
      >
        <AppText variant="caption" color={palette.text.secondary}>
          © OpenFreeMap • © OpenStreetMap
        </AppText>
      </View>
    </View>
  );
}

export { GeographicMapView as GoogleMapView };

const styles = StyleSheet.create({
  container: {
    flex: 1,
    minHeight: 260,
    overflow: 'hidden',
    borderRadius: radius.lg,
    position: 'relative',
  },
  webview: {
    flex: 1,
    minHeight: 260,
    backgroundColor: 'transparent',
  },
  errorBox: {
    minHeight: 260,
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  retryBtn: {
    marginTop: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  attributionPill: {
    position: 'absolute',
    left: spacing.sm,
    bottom: spacing.sm,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.sm,
    borderWidth: 1,
  },
});
