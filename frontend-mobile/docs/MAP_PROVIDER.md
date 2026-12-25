# Map Provider & Offline Fallback

- **Selected Architecture**: Offline-capable, Reanimated schematic campus delivery map (`components/tracking/DeliveryMap.tsx`) using normalized `[0..1]` schematic coordinates (`data/trackingRoutes.ts`).
- **Why Schematic Fallback**: Native map SDKs (`@maplibre/maplibre-react-native`, `react-native-maps`) require custom native dev builds / API keys and cannot bundle public map tiles offline without licensing.
- **Attribution & Honesty**: Clearly labelled `SCHEMATIC CAMPUS ROUTE • LOCAL DEMO` and never presented as real geographic road routing or live GPS.
