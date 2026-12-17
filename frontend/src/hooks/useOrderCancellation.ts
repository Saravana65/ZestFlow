import { useState } from 'react';
import { ApiError, cancelOrder } from '../services/apiClient';

export interface CancellationFeedback {
  type: 'success' | 'error';
  message: string;
}

export function isOrderCancellationEligible(
  order: {
    state: string;
    kot_fired: boolean;
    can_cancel?: boolean | undefined;
    cancellation_deadline?: string | null | undefined;
    kot_trigger_time: string;
  },
  simTimeIso?: string | null,
): boolean {
  if (order.state !== 'SCHEDULED_HOLD' || order.kot_fired || order.can_cancel === false) {
    return false;
  }
  const deadlineIso = order.cancellation_deadline ?? order.kot_trigger_time;
  if (simTimeIso && deadlineIso) {
    const simMs = Date.parse(simTimeIso);
    const deadlineMs = Date.parse(deadlineIso);
    if (Number.isFinite(simMs) && Number.isFinite(deadlineMs) && simMs >= deadlineMs) {
      return false;
    }
  }
  return true;
}

export function useOrderCancellation(onRefresh: () => void) {
  const [cancelTargetId, setCancelTargetId] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelFeedback, setCancelFeedback] = useState<CancellationFeedback | null>(null);

  const confirmCancel = async () => {
    if (!cancelTargetId || cancelling) {
      return;
    }
    setCancelling(true);
    setCancelFeedback(null);
    try {
      await cancelOrder(cancelTargetId);
      setCancelFeedback({
        type: 'success',
        message: `Order ${cancelTargetId} has been cancelled.`,
      });
      setCancelTargetId(null);
      onRefresh();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setCancelFeedback({
          type: 'error',
          message:
            'Your order can no longer be cancelled because kitchen preparation has started or the cancellation deadline has passed.',
        });
      } else {
        setCancelFeedback({
          type: 'error',
          message: err instanceof Error ? err.message : 'Unable to cancel order.',
        });
      }
      setCancelTargetId(null);
      onRefresh();
    } finally {
      setCancelling(false);
    }
  };

  return {
    cancelTargetId,
    cancelling,
    cancelFeedback,
    requestCancel: setCancelTargetId,
    dismissCancel: () => {
      setCancelTargetId(null);
    },
    confirmCancel,
  };
}
