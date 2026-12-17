/**
 * Blending & photo compositing tokens.
 *
 * Note on platform support: Standard React Native / Expo Image does not expose
 * universal cross-platform `mixBlendMode: 'multiply'` without custom native shaders.
 * Rather than mislabeling opacity as multiply blending, ZestFlow uses calibrated
 * dark-tint overlays and gradient scrims so text and badges stay legible on bright
 * food photography in both Light and Dark appearances.
 */
export const blendingTokens = {
  supportsNativeMultiply: false,
  photoWarmWashLight: 'rgba(252, 128, 25, 0.08)',
  photoCoolWashDark: 'rgba(16, 17, 20, 0.24)',
  scrimContrastOverlay: 'rgba(12, 14, 18, 0.34)',
  pillBackdropLight: 'rgba(255, 255, 255, 0.90)',
  pillBackdropDark: 'rgba(22, 24, 28, 0.86)',
} as const;
