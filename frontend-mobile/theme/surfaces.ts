import { radius } from './radius';

/**
 * Concentric radius formula: innerRadius = max(0, outerRadius - inset)
 * Ensures nested images, containers, and badges follow identical arc curvature.
 */
export function getConcentricRadius(outerRadius: number, inset: number): number {
  if (outerRadius >= radius.pill) {
    return radius.pill;
  }
  return Math.max(0, Math.round(outerRadius - inset));
}

export const concentricPairs = {
  heroCard: {
    outer: radius.xl,
    inset: 8,
    inner: getConcentricRadius(radius.xl, 8),
  },
  standardCard: {
    outer: radius.lg,
    inset: 6,
    inner: getConcentricRadius(radius.lg, 6),
  },
  compactCard: {
    outer: radius.md,
    inset: 4,
    inner: getConcentricRadius(radius.md, 4),
  },
  sheet: {
    outer: radius.xxl,
    inset: 12,
    inner: getConcentricRadius(radius.xxl, 12),
  },
  badgeInset: {
    outer: radius.lg,
    inset: 8,
    inner: getConcentricRadius(radius.lg, 8),
  },
} as const;
