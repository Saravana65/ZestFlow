import { DemonstrationRoute, RouteProgressState } from '@/models';

export interface RouteProgressResult {
  progress: RouteProgressState;
  remainingDurationSeconds: number;
}

export function calculateRouteProgress(
  route: DemonstrationRoute,
  elapsedTransitSeconds: number,
): RouteProgressResult {
  const segments = route.segments;
  if (segments.length === 0) {
    const pt = route.points[0] ?? { x: 0.5, y: 0.5 };
    return {
      progress: {
        totalDistanceMeters: route.totalDistanceMeters,
        remainingDistanceMeters: 0,
        currentSegmentIndex: 0,
        segmentProgress: 1,
        riderPosition: pt,
        riderHeadingDeg: 0,
        completionRatio: 1,
        isCompleted: true,
      },
      remainingDurationSeconds: 0,
    };
  }

  const clampedElapsed = Math.max(0, elapsedTransitSeconds);
  const segDurations = segments.map(
    (seg) => seg.baseDurationSeconds * Math.max(0.5, seg.trafficMultiplier),
  );
  const totalWeightedDuration = segDurations.reduce((a, b) => a + b, 0);

  if (clampedElapsed >= totalWeightedDuration) {
    const lastSeg = segments[segments.length - 1];
    const heading =
      (Math.atan2(lastSeg.to.y - lastSeg.from.y, lastSeg.to.x - lastSeg.from.x) *
        180) /
      Math.PI;
    return {
      progress: {
        totalDistanceMeters: route.totalDistanceMeters,
        remainingDistanceMeters: 0,
        currentSegmentIndex: segments.length - 1,
        segmentProgress: 1,
        riderPosition: lastSeg.to,
        riderHeadingDeg: heading,
        completionRatio: 1,
        isCompleted: true,
      },
      remainingDurationSeconds: 0,
    };
  }

  let accSec = 0;
  let activeIndex = 0;
  let segProgress = 0;

  for (let i = 0; i < segments.length; i += 1) {
    const dur = segDurations[i];
    if (clampedElapsed < accSec + dur) {
      activeIndex = i;
      segProgress = Math.max(0, Math.min(1, (clampedElapsed - accSec) / dur));
      break;
    }
    accSec += dur;
  }

  const activeSeg = segments[activeIndex];
  const riderX =
    activeSeg.from.x + (activeSeg.to.x - activeSeg.from.x) * segProgress;
  const riderY =
    activeSeg.from.y + (activeSeg.to.y - activeSeg.from.y) * segProgress;
  const riderHeadingDeg =
    (Math.atan2(
      activeSeg.to.y - activeSeg.from.y,
      activeSeg.to.x - activeSeg.from.x,
    ) *
      180) /
    Math.PI;

  const remainingInActiveDist = activeSeg.distanceMeters * (1 - segProgress);
  const remainingFutureDist = segments
    .slice(activeIndex + 1)
    .reduce((sum, seg) => sum + seg.distanceMeters, 0);
  const remainingDistanceMeters = Math.round(
    remainingInActiveDist + remainingFutureDist,
  );

  const remainingDurationSeconds = Math.max(
    0,
    Math.round(totalWeightedDuration - clampedElapsed),
  );

  const completionRatio = Math.max(
    0,
    Math.min(
      1,
      (route.totalDistanceMeters - remainingDistanceMeters) /
        Math.max(1, route.totalDistanceMeters),
    ),
  );

  return {
    progress: {
      totalDistanceMeters: route.totalDistanceMeters,
      remainingDistanceMeters,
      currentSegmentIndex: activeIndex,
      segmentProgress: segProgress,
      riderPosition: { x: riderX, y: riderY },
      riderHeadingDeg,
      completionRatio,
      isCompleted: false,
    },
    remainingDurationSeconds,
  };
}
