import { useEffect, useMemo, useState } from 'react';
import { CalendarClock, Clock, MapPinned, ReceiptText, RefreshCw } from 'lucide-react';
import { PunctualityBadge } from '../../components/PunctualityBadge';
import { ScheduledDeliveryTimeline } from '../../components/ScheduledDeliveryTimeline';
import { useAsyncData } from '../../hooks/useAsyncData';
import {
  ApiError,
  cancelOrder,
  fetchOrderReviewEligibility,
  fetchOrders,
} from '../../services/apiClient';
import type { OrderReviewEligibility, ReviewScope } from '../../schemas/reviews';
import { WriteReviewDialog } from '../reviews/WriteReviewDialog';
import type { SimulationSnapshot } from '../../types/simulation';
import {
  formatInr,
  formatMinutes,
  formatOrderStateLabel,
  formatSimClock,
} from '../../utils/formatters';
import { evaluatePunctuality, formatKotCountdown } from '../../utils/scheduling';

interface OrdersPageProps {
  snapshot: SimulationSnapshot | null;
  initialTab?: 'all' | 'active' | 'scheduled' | 'completed' | 'cancelled';
  onNavigate: (path: string) => void;
}

export function OrdersPage({ snapshot, initialTab = 'all', onNavigate }: OrdersPageProps) {
  const [prevInitialTab, setPrevInitialTab] = useState(initialTab);
  const [statusGroup, setStatusGroup] = useState<
    'all' | 'active' | 'scheduled' | 'completed' | 'cancelled'
  >(initialTab);
  if (initialTab !== prevInitialTab) {
    setPrevInitialTab(initialTab);
    setStatusGroup(initialTab);
  }

  const [refreshTick, setRefreshTick] = useState(0);
  const [cancelTargetId, setCancelTargetId] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelFeedback, setCancelFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [reviewDialog, setReviewDialog] = useState<{
    orderId: string;
    scope: ReviewScope;
    targetLabel: string;
  } | null>(null);
  const [checkingReviewId, setCheckingReviewId] = useState<string | null>(null);
  const [eligibilityByOrderId, setEligibilityByOrderId] = useState<
    Record<string, OrderReviewEligibility>
  >({});

  const handleOpenReviewScope = (orderId: string, scope: ReviewScope, targetLabel: string) => {
    setCheckingReviewId(`${orderId}:${scope}`);
    setCancelFeedback(null);
    void fetchOrderReviewEligibility(orderId)
      .then((elig) => {
        setEligibilityByOrderId((prev) => ({ ...prev, [orderId]: elig }));
        const eligible =
          scope === 'FOOD_ITEM' ? elig.can_review_food_item : elig.can_review_restaurant;
        if (eligible) {
          setReviewDialog({ orderId, scope, targetLabel });
        } else {
          setCancelFeedback({
            type: 'error',
            message:
              elig.eligibility_block_reason ??
              `${scope === 'FOOD_ITEM' ? 'Food item' : 'Restaurant'} review has already been submitted or is not eligible.`,
          });
        }
      })
      .catch((err: unknown) => {
        setCancelFeedback({
          type: 'error',
          message: err instanceof Error ? err.message : 'Unable to check review eligibility.',
        });
      })
      .finally(() => {
        setCheckingReviewId(null);
      });
  };
  const orderCountKey = snapshot ? String(snapshot.orders.length) : 'none';

  const { data, loading, error } = useAsyncData(
    `orders:${orderCountKey}:${String(refreshTick)}`,
    (signal) => fetchOrders({}, { signal }),
  );

  useEffect(() => {
    const deliveredOrders = (data?.orders ?? []).filter(
      (o) => o.state === 'DELIVERED' && !eligibilityByOrderId[o.order_id],
    );
    if (deliveredOrders.length === 0) return;
    let cancelled = false;
    for (const o of deliveredOrders.slice(0, 10)) {
      void fetchOrderReviewEligibility(o.order_id)
        .then((elig) => {
          if (!cancelled) {
            setEligibilityByOrderId((prev) => ({ ...prev, [o.order_id]: elig }));
          }
        })
        .catch(() => undefined);
    }
    return () => {
      cancelled = true;
    };
  }, [data, eligibilityByOrderId]);

  const mergedOrders = useMemo(() => {
    const orders = data?.orders ?? [];
    const liveById = new Map((snapshot?.orders ?? []).map((o) => [o.order_id, o]));
    const liveIds = snapshot ? new Set(snapshot.orders.map((o) => o.order_id)) : null;

    const synced = orders
      .filter((o) => !liveIds || liveIds.has(o.order_id))
      .map((o) => {
        const live = liveById.get(o.order_id);
        if (!live) {
          return o;
        }
        return {
          ...o,
          rider_id: live.rider_id,
          state: live.state,
          kot_fired: live.kot_fired,
          kpt_remaining_mins: live.kpt_remaining_mins,
          live_eta_mins: live.live_eta_mins,
          freshness_remaining_mins: live.freshness_remaining_mins,
          is_pooled: live.is_pooled,
        };
      });

    return synced.filter((o) => {
      if (statusGroup === 'active') {
        return o.state !== 'DELIVERED' && o.state !== 'SCHEDULED_HOLD' && o.state !== 'CANCELLED';
      }
      if (statusGroup === 'scheduled') {
        return o.target_time !== null || o.state === 'SCHEDULED_HOLD';
      }
      if (statusGroup === 'completed') {
        return o.state === 'DELIVERED';
      }
      if (statusGroup === 'cancelled') {
        return o.state === 'CANCELLED';
      }
      return true;
    });
  }, [data, snapshot, statusGroup]);

  const handleConfirmCancel = async () => {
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
      setRefreshTick((t) => t + 1);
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
      setRefreshTick((t) => t + 1);
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {initialTab === 'scheduled' ? (
            <CalendarClock className="h-5 w-5 text-[#FC8019]" aria-hidden="true" />
          ) : (
            <ReceiptText className="h-5 w-5 text-[#FC8019]" aria-hidden="true" />
          )}
          <h1 className="text-xl font-bold text-[#171717]">
            {initialTab === 'scheduled' ? 'Scheduled Orders' : 'My Orders'}
          </h1>
        </div>

        <button
          type="button"
          onClick={() => {
            setRefreshTick((t) => t + 1);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E5E5] bg-white px-3 py-1.5 text-xs font-medium text-[#171717] hover:bg-[#F5F5F5]"
        >
          <RefreshCw className="h-3.5 w-3.5 text-[#FC8019]" aria-hidden="true" />
          Refresh
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {(
          [
            { key: 'all', label: 'All' },
            { key: 'active', label: 'Active' },
            { key: 'scheduled', label: 'Scheduled' },
            { key: 'completed', label: 'Completed' },
            { key: 'cancelled', label: 'Cancelled' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => {
              setStatusGroup(tab.key);
            }}
            aria-pressed={statusGroup === tab.key}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-medium ${
              statusGroup === tab.key
                ? 'border-[#FC8019] bg-[#FFF3E8] text-[#FC8019]'
                : 'border-[#E5E5E5] bg-white text-[#171717] hover:bg-[#F5F5F5]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading && (
        <div className="space-y-3">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-28 animate-pulse rounded-xl border border-[#E5E5E5] bg-[#F5F5F5]"
            />
          ))}
        </div>
      )}

      {!loading && error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700"
        >
          {error}
        </div>
      )}

      {!loading && !error && mergedOrders.length === 0 && (
        <div className="rounded-xl border border-[#E5E5E5] bg-white p-8 text-center space-y-3">
          <p className="text-sm text-neutral-600">
            No orders in this category for the current session.
          </p>
          <button
            type="button"
            onClick={() => {
              onNavigate('/restaurants');
            }}
            className="rounded-lg bg-[#FC8019] px-4 py-2 text-xs font-semibold text-white hover:bg-[#e57112]"
          >
            Browse Restaurants
          </button>
        </div>
      )}

      {!loading && !error && mergedOrders.length > 0 && (
        <div className="space-y-4">
          {mergedOrders.map((order) => {
            const punctuality = evaluatePunctuality(order, snapshot?.sim_time);
            const kotCountdown = formatKotCountdown(
              order.kot_trigger_time,
              snapshot?.sim_time,
              order.kot_fired,
            );
            const isScheduled = order.target_time !== null || order.state === 'SCHEDULED_HOLD';

            return (
              <article
                key={order.order_id}
                className="rounded-xl border border-[#E5E5E5] bg-white p-4 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-neutral-500">
                        {order.order_id}
                      </span>
                      <span className="rounded-full bg-[#FFF3E8] px-2.5 py-0.5 text-xs font-semibold text-[#FC8019]">
                        {formatOrderStateLabel(order.state)}
                      </span>
                      {isScheduled && order.state !== 'CANCELLED' && (
                        <PunctualityBadge punctuality={punctuality} />
                      )}
                      {order.is_pooled && (
                        <span className="rounded-full border border-[#E5E5E5] bg-[#F5F5F5] px-2 py-0.5 text-[11px] font-medium text-neutral-700">
                          Pooled
                        </span>
                      )}
                    </div>
                    <h2 className="mt-1 text-sm font-bold text-[#171717]">
                      {order.food_item} · {order.restaurant}
                    </h2>
                    <p className="text-xs text-neutral-500">Deliver to: {order.location}</p>
                  </div>

                  <div className="flex items-center gap-3">
                    {order.price_inr !== null && (
                      <span className="font-mono text-sm font-semibold text-[#171717]">
                        {formatInr(order.price_inr)}
                      </span>
                    )}
                    {order.state !== 'CANCELLED' && (
                      <button
                        type="button"
                        onClick={() => {
                          onNavigate(`/tracking/${order.order_id}`);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E5E5] bg-[#F5F5F5] px-3 py-1.5 text-xs font-semibold text-[#171717] hover:border-[#FC8019] hover:text-[#FC8019]"
                      >
                        <MapPinned className="h-3.5 w-3.5 text-[#FC8019]" aria-hidden="true" />
                        Track Order
                      </button>
                    )}
                    {order.state === 'SCHEDULED_HOLD' && (
                      <button
                        type="button"
                        disabled={
                          cancelling ||
                          order.kot_fired ||
                          order.can_cancel === false ||
                          (Boolean(order.cancellation_deadline ?? order.kot_trigger_time) &&
                            Boolean(snapshot?.sim_time) &&
                            Date.parse(snapshot?.sim_time ?? '') >=
                              Date.parse(order.cancellation_deadline ?? order.kot_trigger_time))
                        }
                        onClick={() => {
                          setCancelTargetId(order.order_id);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Cancel Order
                      </button>
                    )}
                    {order.state === 'DELIVERED' &&
                      (() => {
                        const elig = eligibilityByOrderId[order.order_id];
                        const bothSubmitted =
                          elig?.food_item_review_submitted && elig.restaurant_review_submitted;
                        if (bothSubmitted) {
                          return (
                            <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                              Reviewed
                            </span>
                          );
                        }
                        return (
                          <>
                            <button
                              type="button"
                              disabled={
                                checkingReviewId === `${order.order_id}:FOOD_ITEM` ||
                                elig?.food_item_review_submitted === true
                              }
                              onClick={() => {
                                handleOpenReviewScope(order.order_id, 'FOOD_ITEM', order.food_item);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#FC8019] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#FC8019] hover:bg-[#FFF3E8] disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {elig?.food_item_review_submitted
                                ? 'Food Item Reviewed'
                                : checkingReviewId === `${order.order_id}:FOOD_ITEM`
                                  ? 'Checking…'
                                  : 'Review Food Item'}
                            </button>
                            <button
                              type="button"
                              disabled={
                                checkingReviewId === `${order.order_id}:RESTAURANT` ||
                                elig?.restaurant_review_submitted === true
                              }
                              onClick={() => {
                                handleOpenReviewScope(
                                  order.order_id,
                                  'RESTAURANT',
                                  order.restaurant,
                                );
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#E5E5E5] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#171717] hover:border-[#FC8019] hover:text-[#FC8019] disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {elig?.restaurant_review_submitted
                                ? 'Restaurant Reviewed'
                                : checkingReviewId === `${order.order_id}:RESTAURANT`
                                  ? 'Checking…'
                                  : 'Review Restaurant'}
                            </button>
                          </>
                        );
                      })()}
                  </div>
                </div>

                <dl className="grid grid-cols-2 gap-3 border-t border-[#F5F5F5] pt-3 text-xs sm:grid-cols-4">
                  <div>
                    <dt className="text-neutral-500">Live ETA</dt>
                    <dd className="mt-0.5 font-mono font-medium text-[#171717]">
                      {order.state === 'DELIVERED'
                        ? 'Delivered'
                        : order.state === 'CANCELLED'
                          ? 'Cancelled'
                          : formatMinutes(order.live_eta_mins)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-neutral-500">
                      {order.state === 'CANCELLED' ? 'Cancelled At' : 'KOT Trigger'}
                    </dt>
                    <dd className="mt-0.5 font-mono text-[#171717]">
                      {order.state === 'CANCELLED'
                        ? order.cancelled_at
                          ? formatSimClock(order.cancelled_at)
                          : 'Cancelled'
                        : `${formatSimClock(order.kot_trigger_time)} (${kotCountdown})`}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-neutral-500">Target Time</dt>
                    <dd className="mt-0.5 inline-flex items-center gap-1 font-mono text-[#171717]">
                      <Clock className="h-3 w-3 text-[#FC8019]" aria-hidden="true" />
                      {order.target_time ? formatSimClock(order.target_time) : 'Immediate'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-neutral-500">Assigned Rider</dt>
                    <dd className="mt-0.5 font-mono text-[#171717]">
                      {order.rider_id ?? 'Unassigned'}
                    </dd>
                  </div>
                </dl>

                {isScheduled && (
                  <div className="border-t border-[#F5F5F5] pt-3">
                    {order.state === 'SCHEDULED_HOLD' && (
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-medium ${
                            order.kot_fired || order.can_cancel === false
                              ? 'bg-red-50 text-red-700'
                              : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {order.kot_fired || order.can_cancel === false
                            ? (order.cancellation_block_reason ?? 'Cancellation closed')
                            : 'Cancellation available'}
                        </span>
                        <span className="font-mono text-neutral-600">
                          Deadline:{' '}
                          {formatSimClock(order.cancellation_deadline ?? order.kot_trigger_time)} (
                          {formatKotCountdown(
                            order.cancellation_deadline ?? order.kot_trigger_time,
                            snapshot?.sim_time,
                            order.kot_fired,
                          )}
                          )
                        </span>
                      </div>
                    )}
                    <ScheduledDeliveryTimeline
                      state={order.state}
                      createdAt={order.created_at}
                      targetTime={order.target_time}
                      kotTriggerTime={order.kot_trigger_time}
                      kotFired={order.kot_fired}
                      kptRemainingMins={order.kpt_remaining_mins}
                      simTimeIso={snapshot?.sim_time}
                    />
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {cancelFeedback && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-sm ${
            cancelFeedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-800'
          }`}
        >
          {cancelFeedback.message}
        </div>
      )}

      {cancelTargetId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E5E5E5] bg-white p-5 shadow-lg">
            <h2 id="cancel-dialog-title" className="text-base font-bold text-[#171717]">
              Cancel scheduled order?
            </h2>
            <p className="mt-2 text-sm text-neutral-600">
              Your order will not be sent to the restaurant if you cancel before kitchen preparation
              begins.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                disabled={cancelling}
                onClick={() => {
                  setCancelTargetId(null);
                }}
                className="rounded-lg border border-[#E5E5E5] bg-white px-3.5 py-2 text-xs font-semibold text-[#171717] hover:bg-[#F5F5F5] disabled:opacity-50"
              >
                Keep Order
              </button>
              <button
                type="button"
                disabled={cancelling}
                onClick={() => {
                  void handleConfirmCancel();
                }}
                className="rounded-lg bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {cancelling ? 'Cancelling…' : 'Confirm Cancellation'}
              </button>
            </div>
          </div>
        </div>
      )}
      <WriteReviewDialog
        key={reviewDialog ? `${reviewDialog.orderId}:${reviewDialog.scope}` : 'closed'}
        open={reviewDialog !== null}
        orderId={reviewDialog?.orderId ?? ''}
        scope={reviewDialog?.scope ?? 'FOOD_ITEM'}
        targetLabel={reviewDialog?.targetLabel ?? ''}
        onClose={() => {
          setReviewDialog(null);
        }}
        onSubmitted={() => {
          const submittedOrderId = reviewDialog?.orderId;
          setCancelFeedback({
            type: 'success',
            message: 'Thank you! Your review has been submitted.',
          });
          if (submittedOrderId) {
            void fetchOrderReviewEligibility(submittedOrderId)
              .then((elig) => {
                setEligibilityByOrderId((prev) => ({ ...prev, [submittedOrderId]: elig }));
              })
              .catch(() => {
                // Ignore refresh error; user can re-check on click.
              });
          }
          setRefreshTick((t) => t + 1);
        }}
      />
    </div>
  );
}
