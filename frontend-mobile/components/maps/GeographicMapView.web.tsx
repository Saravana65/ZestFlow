import { Ionicons } from '@expo/vector-icons';
import * as maplibregl from 'maplibre-gl';
import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedPressable, AppText } from '@/components/common';
import { useAppTheme } from '@/hooks';
import { iconSizes, radius, spacing } from '@/theme';

import { GoogleMapViewProps } from './mapTypes';

const OPENFREEMAP_LIBERTY_STYLE = 'https://tiles.openfreemap.org/styles/liberty';

let maplibreCssInjected = false;
function ensureMapLibreCss(): void {
  if (maplibreCssInjected || typeof document === 'undefined') return;
  const id = 'maplibre-gl-css';
  if (document.getElementById(id)) {
    maplibreCssInjected = true;
    return;
  }
  const link = document.createElement('link');
  link.id = id;
  link.rel = 'stylesheet';
  link.href = '/maplibre-gl.css';
  document.head.appendChild(link);
  maplibreCssInjected = true;
}

if (typeof maplibregl.setWorkerUrl === 'function') {
  maplibregl.setWorkerUrl('/maplibre-gl-worker.mjs');
}

function createMarkerElement(kind?: string, headingDeg = 0, title?: string): HTMLElement {
  const el = document.createElement('div');
  el.title = title ?? '';
  if (kind === 'rider') {
    el.style.cssText =
      'width:34px;height:34px;border-radius:17px;background:#FC8019;border:2px solid #FFFFFF;box-shadow:0 3px 10px rgba(0,0,0,0.32);display:flex;align-items:center;justify-content:center;color:#FFFFFF;font-size:16px;font-weight:700;';
    el.style.transform = `rotate(${Math.round(headingDeg)}deg)`;
    el.textContent = '🛵';
    return el;
  }
  if (kind === 'restaurant') {
    el.style.cssText =
      'padding:4px 8px;border-radius:14px;background:#FC8019;border:2px solid #FFFFFF;box-shadow:0 2px 8px rgba(0,0,0,0.28);color:#FFFFFF;font-size:11px;font-weight:700;white-space:nowrap;';
    el.textContent = `🍴 ${title ? title.slice(0, 18) : 'Pickup'}`;
    return el;
  }
  if (kind === 'customer') {
    el.style.cssText =
      'padding:4px 8px;border-radius:14px;background:#1BA672;border:2px solid #FFFFFF;box-shadow:0 2px 8px rgba(0,0,0,0.28);color:#FFFFFF;font-size:11px;font-weight:700;white-space:nowrap;';
    el.textContent = `📍 ${title ? title.slice(0, 18) : 'Drop'}`;
    return el;
  }
  el.style.cssText =
    'width:14px;height:14px;border-radius:7px;background:#686B78;border:2px solid #FFFFFF;box-shadow:0 2px 6px rgba(0,0,0,0.25);';
  return el;
}

export function GeographicMapView({
  center,
  zoom = 14,
  markers = [],
  polylines = [],
  fitCoordinates,
  darkMode,
  interactive = true,
  onCenterChangeComplete,
  onMapError,
  onRetry,
  style,
  testID = 'geographic-map-view',
}: GoogleMapViewProps) {
  const { palette, isDark } = useAppTheme();
  const useDark = darkMode ?? isDark;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRefs = useRef<maplibregl.Marker[]>([]);
  const [mapReady, setMapReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!containerRef.current) return;
    ensureMapLibreCss();

    let cancelled = false;
    try {
      const map = new maplibregl.Map({
        container: containerRef.current,
        style: OPENFREEMAP_LIBERTY_STYLE,
        center: [center.longitude, center.latitude],
        zoom,
        interactive,
        attributionControl: false,
      });

      mapRef.current = map;

      map.on('load', () => {
        if (cancelled) return;
        setLoadError(null);
        setMapReady(true);
      });

      map.on('error', (e: { error?: { message?: string } }) => {
        if (cancelled) return;
        const msg = e?.error?.message || 'Unable to load OpenFreeMap tiles.';
        if (!mapReady && msg.toLowerCase().includes('style')) {
          setLoadError(msg);
          onMapError?.(msg);
        }
      });

      if (onCenterChangeComplete) {
        map.on('moveend', () => {
          const c = map.getCenter();
          onCenterChangeComplete({
            latitude: Number(c.lat.toFixed(6)),
            longitude: Number(c.lng.toFixed(6)),
          });
        });
      }

      return () => {
        cancelled = true;
        markerRefs.current.forEach((m) => m.remove());
        markerRefs.current = [];
        map.remove();
        mapRef.current = null;
        setMapReady(false);
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'MapLibre initialization failed.';
      setLoadError(msg);
      onMapError?.(msg);
      return undefined;
    }
  }, [attempt, interactive]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const canvas = map.getCanvas();
    if (canvas) {
      canvas.style.filter = useDark
        ? 'invert(90%) hue-rotate(180deg) brightness(0.95) contrast(0.9)'
        : 'none';
    }
  }, [useDark, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markerRefs.current.forEach((m) => m.remove());
    markerRefs.current = markers.map((mk) => {
      const el = createMarkerElement(mk.kind, mk.headingDeg, mk.title);
      return new maplibregl.Marker({ element: el })
        .setLngLat([mk.coordinate.longitude, mk.coordinate.latitude])
        .addTo(map);
    });
  }, [markers, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    // Remove existing route layers/sources before re-adding
    for (let i = 0; i < 4; i++) {
      const lid = `zf-route-layer-${i}`;
      const sid = `zf-route-src-${i}`;
      if (map.getLayer(lid)) map.removeLayer(lid);
      if (map.getSource(sid)) map.removeSource(sid);
    }

    polylines.forEach((pl, idx) => {
      if (pl.coordinates.length < 2) return;
      const sid = `zf-route-src-${idx}`;
      const lid = `zf-route-layer-${idx}`;
      map.addSource(sid, {
        type: 'geojson',
        data: {
          type: 'Feature',
          properties: {},
          geometry: {
            type: 'LineString',
            coordinates: pl.coordinates.map((c) => [c.longitude, c.latitude]),
          },
        },
      });
      map.addLayer({
        id: lid,
        type: 'line',
        source: sid,
        layout: {
          'line-join': 'round',
          'line-cap': 'round',
        },
        paint: {
          'line-color': pl.strokeColor,
          'line-width': pl.strokeWidth ?? 5,
          'line-opacity': 0.92,
        },
      });
    });
  }, [polylines, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (fitCoordinates && fitCoordinates.length >= 2) {
      const bounds = new maplibregl.LngLatBounds();
      fitCoordinates.forEach((c) => bounds.extend([c.longitude, c.latitude]));
      map.fitBounds(bounds, { padding: 48, duration: 400 });
    } else {
      map.easeTo({
        center: [center.longitude, center.latitude],
        zoom,
        duration: 300,
      });
    }
  }, [center.latitude, center.longitude, fitCoordinates, zoom, mapReady]);

  if (loadError) {
    return (
      <View
        testID={testID}
        style={[
          styles.errorBox,
          {
            backgroundColor: palette.surface.card,
            borderColor: palette.border.subtle,
          },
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
      <div
        ref={containerRef}
        style={{ width: '100%', height: '100%', minHeight: 260 }}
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
