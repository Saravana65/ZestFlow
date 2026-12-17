# Image Perspective, Bending & Blending

- **Dynamic Viewpoint (`components/motion/DynamicViewpointImage.tsx`)**: Scroll-driven `translateY` (`-5.6 px` to `+14 px`) and micro-scale (`1.04` to `1.0`) inside an overflow-clipped container. Integrated on the restaurant hero banner in `app/restaurant/[id].tsx` linked to `scrollY`.
- **Bending Images (`components/motion/BendingImage.tsx`)**: Curved bottom arc boundary (`curveHeight`) framing promotional imagery in `PromotionCarousel` without distorting dish proportions or interactive text.
- **Multiply Blending (`theme/blending.ts`)**: `supportsNativeMultiply` is explicitly `false`. Standard React Native / Expo Image lacks universal cross-platform `mixBlendMode: 'multiply'`, so ZestFlow uses calibrated translucent scrims (`scrimContrastOverlay`, `pillBackdropLight`, `pillBackdropDark`) instead of mislabeling opacity as multiply blending.
