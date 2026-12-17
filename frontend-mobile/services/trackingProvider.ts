import { Order, TrackingScenarioId, TrackingSnapshot } from '@/models';
import { SchedulingClock } from '@/utils';

/**
 * Replaceable provider contract for live/simulated order tracking.
 * Current implementation: DemoTrackingProvider (local deterministic progression).
 * Future Phase 17 implementation: ZestFlowBackendTrackingProvider (/ws/simulation).
 */
export interface TrackingProvider {
  readonly providerName: string;
  getTrackingSnapshot(
    order: Order,
    clock?: SchedulingClock,
    scenarioOverride?: TrackingScenarioId,
  ): TrackingSnapshot;
}
