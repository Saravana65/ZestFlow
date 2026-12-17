export const visualEffectTokens = {
  maskedEdge: {
    defaultFadeWidth: 28,
    compactFadeWidth: 18,
  },
  dynamicViewpoint: {
    maxParallaxPx: 14,
    subtleScale: 1.06,
  },
  bendingImage: {
    curveArcHeight: 16,
    subtlePerspectiveTiltDeg: 1.2,
  },
  blueScribble: {
    primaryColor: '#3975F5',
    highlightColor: '#76A4FF',
    deepColor: '#2454C6',
    strokeWidth: 2.5,
  },
  fadeSweep: {
    durationMs: 280,
    sweepOffsetPx: 10,
  },
  clipReveal: {
    durationMs: 260,
    offsetPx: 12,
  },
} as const;
