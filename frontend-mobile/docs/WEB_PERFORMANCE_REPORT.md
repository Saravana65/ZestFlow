# Web Performance Report — `fix/zestflow-web-ui`

## Preserved & Verified Optimizations
- **Virtualized Lists Retained**: `RestaurantResultsList` (`FlatList` with `initialNumToRender={8}`, `maxToRenderPerBatch={10}`, `windowSize={5}`), `SearchScreen` (`FlatList`), `FeaturedRestaurantsCarousel` (`initialNumToRender={4}`, `windowSize={3}`), and `RestaurantDetailsScreen` (`SectionList`) remain virtualized across all viewports.
- **Static Asset Serving (`scripts/prepare-web.cjs` & `scripts/serve-web.cjs`)**:
  - `expo export --platform web` outputs a single-page bundle (`web.output = "single"`).
  - `prepare-web.cjs` relocates `/assets/node_modules/` to `/assets/expo-vendor/` so Vercel CLI does not strip Expo vector-icon fonts or static assets.
  - `serve-web.cjs` serves `dist/` with SPA fallback (`index.html`), correct MIME types (`font/ttf`, `application/javascript`, `image/webp`, `image/jpeg`), and `vercel.json` headers.
- **Image Proportions**: Constraining `contentMaxWidth` (`1200px` max, 3-column grid on desktop) prevents 16:10 `FoodImage` surfaces from decoding/rasterizing at oversized 1920px widths.
- **Animation Smoothness**: All Reanimated animations (`useReducedMotion()`, `durations`, `FadeSweep`, `AnimatedPressable`, `MagneticButton`) are preserved without adding JS-thread layout thrashing.

## Measurements

The prepared local production export has a 1,148,048-byte uncompressed entry bundle. The available pre-change local export had a 1,148,118-byte entry bundle. These files are separate exports and differ by 70 bytes. The entry size alone does not demonstrate a meaningful page-load improvement.

The browser evidence log records a single navigation at each requested width, elapsed until the visible Demo Mode marker, bytes transferred by that point, and horizontal document overflow. Timing was measured while other checks were running and should not be treated as a repeatable benchmark. Image decode, scrolling FPS, and heap change were not independently isolated.
