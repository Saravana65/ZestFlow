import { Easing } from 'react-native-reanimated';

/**
 * Centralized animation timing, easing, and spring configuration tokens.
 * Designed for 60 FPS native driver / Reanimated worklet execution.
 */
export const durations = {
  instant: 100,
  fast: 150,
  normal: 240,
  slow: 360,
  sheet: 300,
  shimmer: 1200,
} as const;

export const easings = {
  standard: Easing.bezier(0.2, 0, 0, 1),
  easeInOut: Easing.bezier(0.42, 0, 0.58, 1),
  decelerate: Easing.bezier(0, 0, 0.2, 1),
  accelerate: Easing.bezier(0.4, 0, 1, 1),
  linear: Easing.linear,
} as const;

export const springs = {
  everyday: {
    damping: 26,
    stiffness: 280,
    mass: 1,
    overshootClamping: true,
  },
  snappy: {
    damping: 20,
    stiffness: 280,
    mass: 0.8,
  },
  gentle: {
    damping: 24,
    stiffness: 180,
    mass: 1,
  },
  bouncy: {
    damping: 12,
    stiffness: 240,
    mass: 0.8,
  },
} as const;

export const interactionScales = {
  pressDown: 0.97,
  pressSubtle: 0.98,
  squashToggle: 0.92,
  heartPop: 1.16,
  rest: 1,
} as const;

export const popoverScales = {
  initial: 0.95,
  final: 1,
  exit: 0.96,
} as const;

export const motionDurations = {
  touchFeedback: 80,
  micro: 150,
  popoverEnter: 220,
  popoverExit: 130,
  component: 240,
  screen: 320,
  expansion: 400,
  holdConfirm: 900,
} as const;

export const gestureResistance = {
  overscrollDamping: 0.35,
  maxOverscrollPx: 44,
  magneticMaxOffset: 6,
  maxVelocityTiltDeg: 3.5,
} as const;

export const staggerIntervals = {
  fast: 35,
  normal: 55,
} as const;

export const fittsTargets = {
  minTouchSize: 48,
  hitSlopDefault: { top: 8, bottom: 8, left: 8, right: 8 },
} as const;

export const animations = {
  durations,
  motionDurations,
  easings,
  springs,
  interactionScales,
  popoverScales,
  gestureResistance,
  staggerIntervals,
  fittsTargets,
} as const;
