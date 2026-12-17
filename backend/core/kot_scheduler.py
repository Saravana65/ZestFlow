from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timedelta
import heapq
from typing import Literal, Optional

EventType = Literal["KOT_TRIGGER", "RIDER_DISPATCH"]


@dataclass(frozen=True)
class KOTCalculation:
    target_time: datetime
    kpt_mins: float
    transit_mins: float
    approach_mins: float
    operational_buffer_mins: float
    handover_buffer_mins: float
    kot_trigger_time: datetime
    estimated_food_ready_time: datetime
    planned_rider_dispatch_time: datetime
    estimated_pickup_time: datetime
    predicted_delivery_time: datetime
    effective_prep_and_approach_mins: float


@dataclass(frozen=True)
class DueScheduleEvent:
    event_type: EventType
    order_id: str
    scheduled_time: datetime


class KOTScheduler:
    """
    Reverse-scheduled Kitchen Order Ticket (KOT) & rider dispatch priority queue.

    Formula:
      T_KOT = T_target - (max(T_KPT, T_approach_overlap) + T_transit + T_handover + T_buffer)
      T_dispatch = T_food_ready - T_approach
    When rider approach overlaps with preparation after KOT, only max(T_KPT, T_approach) counts
    against end-to-end fulfillment instead of double-counting both durations.
    Each KOT fires strictly once across concurrent ticks, time-scale shifts, or retries.
    """

    def __init__(
        self,
        default_buffer_mins: float = 5.0,
        default_handover_mins: float = 1.5,
        reschedule_threshold_mins: float = 2.0,
    ) -> None:
        self.default_buffer_mins = max(0.0, float(default_buffer_mins))
        self.default_handover_mins = max(0.0, float(default_handover_mins))
        self.reschedule_threshold_mins = max(0.0, float(reschedule_threshold_mins))

        self._heap: list[tuple[float, int, str, str, int]] = []
        self._seq: int = 0
        self._active_revision: dict[tuple[str, str], int] = {}
        self.fired_kot_orders: set[str] = set()
        self.fired_dispatch_orders: set[str] = set()
        self.cancelled_orders: set[str] = set()

    def calculate_schedule(
        self,
        target_time: datetime,
        kpt_mins: float,
        transit_mins: float,
        approach_mins: float = 1.0,
        operational_buffer_mins: Optional[float] = None,
        handover_buffer_mins: Optional[float] = None,
    ) -> KOTCalculation:
        buf = self.default_buffer_mins if operational_buffer_mins is None else max(0.0, operational_buffer_mins)
        handover = (
            self.default_handover_mins
            if handover_buffer_mins is None
            else max(0.0, handover_buffer_mins)
        )
        kpt = max(0.0, float(kpt_mins))
        transit = max(0.0, float(transit_mins))
        approach = max(0.0, float(approach_mins))

        # Overlap model: rider approaches while kitchen prepares
        effective_prep_stage = max(kpt, approach)
        total_lead_mins = effective_prep_stage + transit + handover + buf

        kot_dt = target_time - timedelta(minutes=total_lead_mins)
        food_ready_dt = kot_dt + timedelta(minutes=kpt)
        dispatch_dt = food_ready_dt - timedelta(minutes=approach)
        pickup_dt = max(food_ready_dt, dispatch_dt + timedelta(minutes=approach))
        predicted_deliv_dt = pickup_dt + timedelta(minutes=transit + handover)

        return KOTCalculation(
            target_time=target_time,
            kpt_mins=round(kpt, 3),
            transit_mins=round(transit, 3),
            approach_mins=round(approach, 3),
            operational_buffer_mins=round(buf, 3),
            handover_buffer_mins=round(handover, 3),
            kot_trigger_time=kot_dt,
            estimated_food_ready_time=food_ready_dt,
            planned_rider_dispatch_time=dispatch_dt,
            estimated_pickup_time=pickup_dt,
            predicted_delivery_time=predicted_deliv_dt,
            effective_prep_and_approach_mins=round(effective_prep_stage, 3),
        )

    def schedule_order(
        self,
        order_id: str,
        kot_trigger_time: datetime,
        dispatch_time: datetime,
    ) -> int:
        """Enqueue or reschedule events for order_id using monotonically increasing revisions."""
        self.cancelled_orders.discard(order_id)
        rev = self._active_revision.get(("KOT_TRIGGER", order_id), 0) + 1

        if order_id not in self.fired_kot_orders:
            self._active_revision[("KOT_TRIGGER", order_id)] = rev
            self._seq += 1
            heapq.heappush(
                self._heap,
                (kot_trigger_time.timestamp(), self._seq, "KOT_TRIGGER", order_id, rev),
            )

        if order_id not in self.fired_dispatch_orders:
            d_rev = self._active_revision.get(("RIDER_DISPATCH", order_id), 0) + 1
            self._active_revision[("RIDER_DISPATCH", order_id)] = d_rev
            self._seq += 1
            heapq.heappush(
                self._heap,
                (dispatch_time.timestamp(), self._seq, "RIDER_DISPATCH", order_id, d_rev),
            )

        return rev

    def should_reschedule(
        self,
        order_id: str,
        previous_kot_time: datetime,
        new_kot_time: datetime,
        force: bool = False,
    ) -> bool:
        """Guard against thrashing when KOT has already fired or delta is below stability threshold."""
        if order_id in self.fired_kot_orders or order_id in self.cancelled_orders:
            return False
        if force:
            return True
        delta_mins = abs((new_kot_time - previous_kot_time).total_seconds()) / 60.0
        return delta_mins >= self.reschedule_threshold_mins

    def cancel_order(self, order_id: str) -> None:
        self.cancelled_orders.add(order_id)
        self._active_revision.pop(("KOT_TRIGGER", order_id), None)
        self._active_revision.pop(("RIDER_DISPATCH", order_id), None)

    def mark_kot_fired_manually(self, order_id: str) -> bool:
        """Prevent duplicate KOT execution if an order fired immediately on creation."""
        if order_id in self.fired_kot_orders:
            return False
        self.fired_kot_orders.add(order_id)
        self._active_revision.pop(("KOT_TRIGGER", order_id), None)
        return True

    def pop_due_events(self, sim_now: datetime) -> list[DueScheduleEvent]:
        """Pop all non-stale events whose scheduled timestamp <= sim_now."""
        now_ts = sim_now.timestamp()
        due: list[DueScheduleEvent] = []

        while self._heap and self._heap[0][0] <= now_ts:
            ev_ts, _, ev_type, order_id, rev = heapq.heappop(self._heap)
            if order_id in self.cancelled_orders:
                continue
            current_rev = self._active_revision.get((ev_type, order_id))
            if current_rev is None or rev != current_rev:
                continue

            if ev_type == "KOT_TRIGGER":
                if order_id in self.fired_kot_orders:
                    continue
                self.fired_kot_orders.add(order_id)
                self._active_revision.pop(("KOT_TRIGGER", order_id), None)
            else:
                if order_id in self.fired_dispatch_orders:
                    continue
                self.fired_dispatch_orders.add(order_id)
                self._active_revision.pop(("RIDER_DISPATCH", order_id), None)

            due.append(
                DueScheduleEvent(
                    event_type=ev_type,  # type: ignore[arg-type]
                    order_id=order_id,
                    scheduled_time=datetime.fromtimestamp(ev_ts, tz=sim_now.tzinfo),
                )
            )
        return due

    def pending_count(self) -> int:
        active_kots = {
            oid
            for (ev, oid) in self._active_revision
            if ev == "KOT_TRIGGER" and oid not in self.fired_kot_orders and oid not in self.cancelled_orders
        }
        return len(active_kots)

    def reset(self) -> None:
        self._heap.clear()
        self._seq = 0
        self._active_revision.clear()
        self.fired_kot_orders.clear()
        self.fired_dispatch_orders.clear()
        self.cancelled_orders.clear()
