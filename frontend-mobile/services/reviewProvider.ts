import { LivePulseAggregate, OrderReviewRecord } from '@/models';
import { SchedulingClock } from '@/utils';

/**
 * Replaceable provider contract for Live-Pulse Reviews.
 * Current implementation: DemoReviewProvider (local verified simulation orders).
 * Future Phase 17 implementation: ZestFlowBackendReviewProvider.
 */
export interface ReviewProvider {
  readonly providerName: string;
  getRestaurantAggregate(
    restaurantId: string,
    reviews: OrderReviewRecord[],
    clock?: SchedulingClock,
  ): LivePulseAggregate;
  getDishAggregate(
    foodItemId: string,
    reviews: OrderReviewRecord[],
    clock?: SchedulingClock,
  ): LivePulseAggregate;
}
