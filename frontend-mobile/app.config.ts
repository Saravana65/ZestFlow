import type { ConfigContext, ExpoConfig } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  plugins: [...(config.plugins ?? []), "expo-secure-store",
    ...(process.env.EXPO_PUBLIC_ZESTFLOW_BACKEND_URL === "https://localhost:8443" ? ["./plugins/usb.js"] : [])],
  name: config.name ?? 'ZestFlow',
  slug: config.slug ?? 'zestflow-mobile',
  extra: {
    ...config.extra,
    freeMaps: {
      provider: 'openfreemap',
      styleUrl: 'https://tiles.openfreemap.org/styles/liberty',
      attribution: '© OpenFreeMap • © OpenStreetMap contributors',
    },
  },
});
