from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Optional

from core.clustering import (
    ClusterOrderPoint,
    ClusteringConfig,
    find_geographic_pool_candidates,
)
from core.delivery_prediction import OnTimeDeliveryPredictor
from core.delivery_slots import (
    DeliverySlotConflictError,
    DeliverySlotManager,
    match_campus_break,
)
from core.dispatch_scheduler import RiderDispatchScheduler, RiderDispatchSnapshot
from core.dynamic_eta import DynamicETAEngine
from core.kitchen_capacity import KitchenCapacityError, KitchenCapacityManager
from core.kot_scheduler import KOTScheduler
from core.reviews import build_restaurant_branch_id, normalize_restaurant_slug
from models.scheduling import (
    DEFAULT_CAMPUS_BREAK_PROFILES,
    CampusBreakProfile,
    ScheduleEstimateResponse,
    ScheduledOrderPlan,
    ScheduleStatus,
)


class ImpossibleScheduleError(ValueError):
    """Raised when target_time is in the past, too far ahead, or physically impossible."""

    def __init__(self, message: str, alternative_slots: Optional[list[str]] = None) -> None:
        super().__init__(message)
        self.alternative_slots = alternative_slots or []


class SchedulingConflictError(RuntimeError):
    """Raised when rescheduling or cancellation is disallowed for the order's current state."""


@dataclass(frozen=True)
class TimelyOrderingConfig:
    enabled: bool = True
    delivery_slot_minutes: int = 15
    max_advance_order_hours: int = 168
    default_kitchen_capacity: int = 12
    default_kitchen_slot_minutes: int = 15
    operational_buffer_mins: float = 2.5
    handover_buffer_mins: float = 1.5
    scheduled_pool_window_mins: float = 10.0
    max_early_delivery_mins: float = 5.0
    max_late_delivery_mins: float = 5.0
    kot_reschedule_threshold_mins: float = 2.0
    persistence_enabled: bool = True
    restore_on_startup: bool = False


class TimelyOrderingEngine:
    """
    Centralized Timely Ordering coordinator orchestrating reverse-scheduled KOT timing,
    kitchen capacity slots, concurrent delivery slot reservations, scheduled pooling,
    rider dispatch scheduling, and cancellation/rescheduling.
    """

    def __init__(
        self,
        config: Optional[TimelyOrderingConfig] = None,
        kitchen_capacity: Optional[KitchenCapacityManager] = None,
        delivery_slots: Optional[DeliverySlotManager] = None,
        kot_scheduler: Optional[KOTScheduler] = None,
        dispatch_scheduler: Optional[RiderDispatchScheduler] = None,
        eta_engine: Optional[DynamicETAEngine] = None,
        predictor: Optional[OnTimeDeliveryPredictor] = None,
        break_profiles: tuple[CampusBreakProfile, ...] = DEFAULT_CAMPUS_BREAK_PROFILES,
    ) -> None:
        self.config = config or TimelyOrderingConfig()
        self.break_profiles = break_profiles
        self.kitchen_capacity = kitchen_capacity or KitchenCapacityManager(
            default_capacity=self.config.default_kitchen_capacity,
            slot_minutes=self.config.default_kitchen_slot_minutes,
        )
        self.delivery_slots = delivery_slots or DeliverySlotManager(
            kitchen_capacity=self.kitchen_capacity,
            slot_minutes=self.config.delivery_slot_minutes,
            break_profiles=self.break_profiles,
        )
        self.kot_scheduler = kot_scheduler or KOTScheduler(
            default_buffer_mins=self.config.operational_buffer_mins,
            default_handover_mins=self.config.handover_buffer_mins,
            reschedule_threshold_mins=self.config.kot_reschedule_threshold_mins,
        )
        self.dispatch_scheduler = dispatch_scheduler or RiderDispatchScheduler()
        self.eta_engine = eta_engine or DynamicETAEngine()
        self.predictor = predictor or OnTimeDeliveryPredictor(
            max_late_tolerance_mins=self.config.max_late_delivery_mins
        )
        self.plans: dict[str, ScheduledOrderPlan] = {}
        self._order_coords: dict[str, tuple[list[float], list[float]]] = {}
        self.scheduled_pools: dict[str, list[str]] = {}

    def validate_requested_target_time(
        self,
        sim_now: datetime,
        target_dt: datetime,
        kpt_mins: float,
        min_kpt_mins: float,
        transit_mins: float,
        restaurant: str,
    ) -> None:
        if target_dt <= sim_now:
            raise ImpossibleScheduleError(
                "target_time must be strictly in the future relative to sim_time"
            )
        max_ahead = timedelta(hours=self.config.max_advance_order_hours)
        if (target_dt - sim_now) > max_ahead:
            raise ImpossibleScheduleError(
                f"target_time exceeds MAX_ADVANCE_ORDER_HOURS ({self.config.max_advance_order_hours}h)"
            )

        lead_from_now_mins = (target_dt - sim_now).total_seconds() / 60.0
        minimum_physical_mins = max(0.0, min_kpt_mins) + max(0.0, transit_mins)
        if lead_from_now_mins + self.config.max_late_delivery_mins < minimum_physical_mins:
            earliest_feasible = sim_now + timedelta(
                minutes=kpt_mins + transit_mins + self.config.handover_buffer_mins
            )
            alts = self.delivery_slots.get_available_slots(
                restaurant=restaurant,
                start_dt=earliest_feasible,
                horizon_hours=2,
                estimated_lead_mins=kpt_mins + transit_mins,
            )
            alt_keys = [s.slot_key for s in alts if s.available][:4]
            raise ImpossibleScheduleError(
                f"Requested delivery in {round(lead_from_now_mins, 1)} mins is infeasible: "
                f"minimum preparation + transit requires at least {round(minimum_physical_mins, 1)} mins.",
                alternative_slots=alt_keys,
            )

    def estimate_schedule(
        self,
        restaurant: str,
        food_item: str,
        sim_now: datetime,
        target_dt: Optional[datetime],
        kpt_mins: float,
        min_kpt_mins: float,
        max_kpt_mins: float,
        transit_mins: float,
        approach_mins: float = 1.0,
    ) -> ScheduleEstimateResponse:
        effective_target = target_dt or (
            sim_now
            + timedelta(
                minutes=max(kpt_mins, approach_mins)
                + transit_mins
                + self.config.handover_buffer_mins
            )
        )
        calc = self.kot_scheduler.calculate_schedule(
            target_time=effective_target,
            kpt_mins=kpt_mins,
            transit_mins=transit_mins,
            approach_mins=approach_mins,
        )
        feasible = True
        reason: Optional[str] = None
        alt_slots: list[str] = []

        if target_dt is not None:
            try:
                self.validate_requested_target_time(
                    sim_now=sim_now,
                    target_dt=target_dt,
                    kpt_mins=kpt_mins,
                    min_kpt_mins=min_kpt_mins,
                    transit_mins=transit_mins,
                    restaurant=restaurant,
                )
            except ImpossibleScheduleError as exc:
                feasible = False
                reason = str(exc)
                alt_slots = list(exc.alternative_slots)

        kot_check_dt = max(sim_now, calc.kot_trigger_time)
        k_avail = self.kitchen_capacity.can_reserve_slot(restaurant, kot_check_dt)
        d_slots = self.delivery_slots.get_available_slots(
            restaurant=restaurant,
            start_dt=effective_target - timedelta(minutes=self.config.delivery_slot_minutes),
            horizon_hours=2,
            estimated_lead_mins=kpt_mins + transit_mins,
        )
        d_avail = any(
            s.slot_key == self.delivery_slots.slot_key(effective_target)[0] and s.available
            for s in d_slots
        )
        if feasible and (not k_avail or not d_avail):
            feasible = False
            reason = "Requested kitchen or delivery slot is at capacity"
            alt_slots = self.kitchen_capacity.find_alternative_slots(restaurant, kot_check_dt)

        return ScheduleEstimateResponse(
            feasible=feasible,
            restaurant=restaurant,
            food_item=food_item,
            target_time=target_dt.isoformat() if target_dt else None,
            kot_trigger_time=kot_check_dt.isoformat(),
            estimated_food_ready_time=(kot_check_dt + timedelta(minutes=kpt_mins)).isoformat(),
            planned_rider_dispatch_time=max(sim_now, calc.planned_rider_dispatch_time).isoformat(),
            predicted_delivery_time=(
                max(sim_now, kot_check_dt)
                + timedelta(minutes=max(kpt_mins, approach_mins) + transit_mins + self.config.handover_buffer_mins)
            ).isoformat(),
            estimated_kpt_mins=round(kpt_mins, 2),
            min_kpt_mins=round(min_kpt_mins, 2),
            max_kpt_mins=round(max_kpt_mins, 2),
            estimated_transit_mins=round(transit_mins, 2),
            operational_buffer_mins=self.config.operational_buffer_mins,
            handover_buffer_mins=self.config.handover_buffer_mins,
            freshness_limit_mins=30.0,
            kitchen_slot_available=k_avail,
            delivery_slot_available=d_avail,
            alternative_slots=alt_slots,
            reason=reason,
        )

    async def register_order_schedule(
        self,
        order_id: str,
        restaurant: str,
        restaurant_branch_id: str,
        food_item: str,
        location: str,
        sim_now: datetime,
        target_dt: Optional[datetime],
        kpt_mins: float,
        min_kpt_mins: float,
        max_kpt_mins: float,
        prep_provenance: str,
        transit_mins: float,
        freshness_limit_mins: float,
        restaurant_coords: list[float],
        drop_coords: list[float],
        riders: list[RiderDispatchSnapshot],
        buffer_mins: Optional[float] = None,
    ) -> ScheduledOrderPlan:
        """
        Validate, reserve kitchen & delivery slots, compute reverse KOT + rider dispatch,
        and evaluate pre-KOT scheduled pooling opportunities.
        """
        approach_est = 1.0
        if riders:
            approach_est = min(
                self.dispatch_scheduler.estimate_approach_mins(
                    r.lat, r.lon, restaurant_coords[0], restaurant_coords[1]
                )
                for r in riders
            )

        if target_dt is not None:
            self.validate_requested_target_time(
                sim_now=sim_now,
                target_dt=target_dt,
                kpt_mins=kpt_mins,
                min_kpt_mins=min_kpt_mins,
                transit_mins=transit_mins,
                restaurant=restaurant,
            )
            calc = self.kot_scheduler.calculate_schedule(
                target_time=target_dt,
                kpt_mins=kpt_mins,
                transit_mins=transit_mins,
                approach_mins=approach_est,
                operational_buffer_mins=buffer_mins,
            )
            kot_dt = calc.kot_trigger_time
            if kot_dt <= sim_now:
                kot_dt = sim_now
                food_ready_dt = kot_dt + timedelta(minutes=kpt_mins)
                schedule_status: ScheduleStatus = "KOT_FIRED"
                kot_fired = True
            else:
                food_ready_dt = calc.estimated_food_ready_time
                schedule_status = "SCHEDULED_HOLD"
                kot_fired = False
        else:
            kot_dt = sim_now
            food_ready_dt = sim_now + timedelta(minutes=kpt_mins)
            schedule_status = "KOT_FIRED"
            kot_fired = True

        freshness_deadline = food_ready_dt + timedelta(minutes=freshness_limit_mins)
        dispatch_plan = self.dispatch_scheduler.plan_dispatch(
            riders=riders,
            restaurant_coords=restaurant_coords,
            food_ready_time=food_ready_dt,
            sim_now=sim_now,
            freshness_deadline=freshness_deadline,
            transit_mins=transit_mins,
            handover_mins=self.config.handover_buffer_mins,
        )
        planned_dispatch_dt = max(kot_dt, dispatch_plan.planned_dispatch_time)
        pickup_dt = max(food_ready_dt, dispatch_plan.predicted_pickup_arrival)
        predicted_deliv_dt = pickup_dt + timedelta(
            minutes=transit_mins + self.config.handover_buffer_mins
        )
        slot_ref = target_dt or predicted_deliv_dt

        d_key, k_key = await self.delivery_slots.reserve_slot(
            order_id=order_id,
            restaurant=restaurant,
            target_dt=slot_ref,
            kot_dt=kot_dt,
            mark_kitchen_active=kot_fired,
        )

        if kot_fired:
            self.kot_scheduler.mark_kot_fired_manually(order_id)
        else:
            self.kot_scheduler.schedule_order(
                order_id=order_id,
                kot_trigger_time=kot_dt,
                dispatch_time=planned_dispatch_dt,
            )

        brk = match_campus_break(slot_ref, self.break_profiles)
        plan = ScheduledOrderPlan(
            order_id=order_id,
            restaurant_id=normalize_restaurant_slug(restaurant),
            restaurant_name=restaurant,
            restaurant_branch_id=restaurant_branch_id or build_restaurant_branch_id(restaurant, coords=restaurant_coords),
            food_item=food_item,
            location=location,
            created_at=sim_now.isoformat(),
            target_time=target_dt.isoformat() if target_dt else None,
            estimated_kpt_mins=round(kpt_mins, 2),
            min_kpt_mins=round(min_kpt_mins, 2),
            max_kpt_mins=round(max_kpt_mins, 2),
            prep_uncertainty_mins=round(max(0.5, (max_kpt_mins - min_kpt_mins) / 4.0), 2),
            prep_provenance=prep_provenance,
            estimated_transit_mins=round(transit_mins, 2),
            rider_approach_mins=round(dispatch_plan.approach_duration_mins, 2),
            operational_buffer_mins=(
                self.config.operational_buffer_mins if buffer_mins is None else float(buffer_mins)
            ),
            handover_buffer_mins=self.config.handover_buffer_mins,
            kot_trigger_time=kot_dt.isoformat(),
            estimated_food_ready_time=food_ready_dt.isoformat(),
            planned_rider_dispatch_time=planned_dispatch_dt.isoformat(),
            estimated_pickup_time=pickup_dt.isoformat(),
            predicted_delivery_time=predicted_deliv_dt.isoformat(),
            freshness_deadline=freshness_deadline.isoformat(),
            freshness_limit_mins=freshness_limit_mins,
            kitchen_slot_key=k_key,
            delivery_slot_key=d_key,
            assigned_rider_id=dispatch_plan.rider_id,
            campus_break_tag=brk.break_name if brk else None,
            kot_fired=kot_fired,
            schedule_status=schedule_status,
            revision=1,
        )
        self.plans[order_id] = plan
        self._order_coords[order_id] = (list(restaurant_coords), list(drop_coords))

        if not kot_fired:
            self._evaluate_scheduled_pool(order_id)
        return self.plans[order_id]

    def _evaluate_scheduled_pool(self, order_id: str) -> Optional[str]:
        """
        Pre-plan compatible SCHEDULED_HOLD orders within scheduled_pool_window_mins
        that share geographic cluster & protect freshness deadlines without delaying
        already-accepted delivery commitments.
        """
        new_plan = self.plans.get(order_id)
        if new_plan is None or new_plan.kot_fired or new_plan.schedule_status == "CANCELLED":
            return None
        new_coords = self._order_coords.get(order_id)
        if new_coords is None or not new_plan.target_time:
            return None

        new_target = datetime.fromisoformat(new_plan.target_time)
        new_pt = ClusterOrderPoint(
            order_id=order_id,
            restaurant=new_plan.restaurant_name,
            location=new_plan.location,
            restaurant_coords=new_coords[0],
            drop_coords=new_coords[1],
        )

        # Avoid pooling restrictive short-freshness items (e.g. ice cream <= 10m) with unrelated slow items
        for other_id, other_plan in self.plans.items():
            if other_id == order_id or other_plan.kot_fired or other_plan.schedule_status == "CANCELLED":
                continue
            if not other_plan.target_time or other_id not in self._order_coords:
                continue

            other_target = datetime.fromisoformat(other_plan.target_time)
            window_diff = abs((new_target - other_target).total_seconds()) / 60.0
            if window_diff > self.config.scheduled_pool_window_mins:
                continue

            other_coords = self._order_coords[other_id]
            other_pt = ClusterOrderPoint(
                order_id=other_id,
                restaurant=other_plan.restaurant_name,
                location=other_plan.location,
                restaurant_coords=other_coords[0],
                drop_coords=other_coords[1],
            )
            if not find_geographic_pool_candidates(new_pt, [other_pt], ClusteringConfig()):
                continue

            # Freshness protection: reject pre-pool if short-freshness food would spoil before delivery
            min_fresh = min(new_plan.freshness_limit_mins, other_plan.freshness_limit_mins)
            combined_est_transit = max(new_plan.estimated_transit_mins, other_plan.estimated_transit_mins) + 3.0
            if combined_est_transit > min_fresh:
                continue

            # Do not delay existing order beyond its requested delivery tolerance
            existing_pred = datetime.fromisoformat(other_plan.predicted_delivery_time)
            if (existing_pred - other_target).total_seconds() / 60.0 > self.config.max_late_delivery_mins:
                continue

            pool_id = other_plan.planned_pool_id or f"SPOOL_{other_id}"
            members = self.scheduled_pools.setdefault(pool_id, [other_id])
            if len(members) >= 3:
                continue
            if order_id not in members:
                members.append(order_id)
            self.plans[other_id] = other_plan.model_copy(update={"planned_pool_id": pool_id})
            self.plans[order_id] = new_plan.model_copy(update={"planned_pool_id": pool_id})
            return pool_id
        return None

    async def recalculate_on_traffic(
        self,
        sim_now: datetime,
        traffic_factor: float = 1.5,
    ) -> list[ScheduledOrderPlan]:
        """Re-evaluate un-fired SCHEDULED_HOLD orders when traffic conditions change."""
        updated: list[ScheduledOrderPlan] = []
        for oid, plan in list(self.plans.items()):
            if plan.kot_fired or plan.schedule_status in ("CANCELLED", "COMPLETED") or not plan.target_time:
                continue
            target_dt = datetime.fromisoformat(plan.target_time)
            new_transit = round(plan.estimated_transit_mins * max(1.0, traffic_factor), 2)
            calc = self.kot_scheduler.calculate_schedule(
                target_time=target_dt,
                kpt_mins=plan.estimated_kpt_mins,
                transit_mins=new_transit,
                approach_mins=plan.rider_approach_mins * max(1.0, traffic_factor),
                operational_buffer_mins=plan.operational_buffer_mins,
                handover_buffer_mins=plan.handover_buffer_mins,
            )
            prev_kot = datetime.fromisoformat(plan.kot_trigger_time)
            new_kot = max(sim_now, calc.kot_trigger_time)
            if not self.kot_scheduler.should_reschedule(oid, prev_kot, new_kot):
                continue

            rev = self.kot_scheduler.schedule_order(
                oid,
                kot_trigger_time=new_kot,
                dispatch_time=max(new_kot, calc.planned_rider_dispatch_time),
            )
            new_ready = new_kot + timedelta(minutes=plan.estimated_kpt_mins)
            new_pred = new_ready + timedelta(minutes=new_transit + plan.handover_buffer_mins)
            new_plan = plan.model_copy(
                update={
                    "estimated_transit_mins": new_transit,
                    "kot_trigger_time": new_kot.isoformat(),
                    "estimated_food_ready_time": new_ready.isoformat(),
                    "planned_rider_dispatch_time": max(new_kot, calc.planned_rider_dispatch_time).isoformat(),
                    "predicted_delivery_time": new_pred.isoformat(),
                    "revision": plan.revision + max(1, rev - rev + 1),
                }
            )
            self.plans[oid] = new_plan
            updated.append(new_plan)
        return updated

    async def reschedule_order(
        self,
        order_id: str,
        new_target_dt: datetime,
        sim_now: datetime,
    ) -> ScheduledOrderPlan:
        plan = self.plans.get(order_id)
        if plan is None:
            raise KeyError(f"Unknown scheduled order_id: {order_id}")
        if plan.kot_fired or plan.schedule_status not in ("SCHEDULED_HOLD", "RESCHEDULED"):
            raise SchedulingConflictError(
                f"Order {order_id} cannot be rescheduled once preparation has begun ({plan.schedule_status})"
            )

        self.validate_requested_target_time(
            sim_now=sim_now,
            target_dt=new_target_dt,
            kpt_mins=plan.estimated_kpt_mins,
            min_kpt_mins=plan.min_kpt_mins,
            transit_mins=plan.estimated_transit_mins,
            restaurant=plan.restaurant_name,
        )
        calc = self.kot_scheduler.calculate_schedule(
            target_time=new_target_dt,
            kpt_mins=plan.estimated_kpt_mins,
            transit_mins=plan.estimated_transit_mins,
            approach_mins=plan.rider_approach_mins,
            operational_buffer_mins=plan.operational_buffer_mins,
            handover_buffer_mins=plan.handover_buffer_mins,
        )
        new_kot = max(sim_now, calc.kot_trigger_time)
        d_key, k_key = await self.delivery_slots.reserve_slot(
            order_id=order_id,
            restaurant=plan.restaurant_name,
            target_dt=new_target_dt,
            kot_dt=new_kot,
            mark_kitchen_active=False,
        )
        self.kot_scheduler.schedule_order(
            order_id,
            kot_trigger_time=new_kot,
            dispatch_time=max(new_kot, calc.planned_rider_dispatch_time),
        )
        new_ready = new_kot + timedelta(minutes=plan.estimated_kpt_mins)
        new_pred = max(new_ready, max(new_kot, calc.planned_rider_dispatch_time) + timedelta(minutes=plan.rider_approach_mins)) + timedelta(
            minutes=plan.estimated_transit_mins + plan.handover_buffer_mins
        )
        updated = plan.model_copy(
            update={
                "target_time": new_target_dt.isoformat(),
                "kot_trigger_time": new_kot.isoformat(),
                "estimated_food_ready_time": new_ready.isoformat(),
                "planned_rider_dispatch_time": max(new_kot, calc.planned_rider_dispatch_time).isoformat(),
                "predicted_delivery_time": new_pred.isoformat(),
                "freshness_deadline": (new_ready + timedelta(minutes=plan.freshness_limit_mins)).isoformat(),
                "kitchen_slot_key": k_key,
                "delivery_slot_key": d_key,
                "schedule_status": "RESCHEDULED",
                "revision": plan.revision + 1,
            }
        )
        self.plans[order_id] = updated
        return updated

    async def cancel_order(self, order_id: str) -> ScheduledOrderPlan:
        plan = self.plans.get(order_id)
        if plan is None:
            raise KeyError(f"Unknown order_id: {order_id}")
        if plan.schedule_status in ("COMPLETED", "CANCELLED"):
            raise SchedulingConflictError(
                f"Order {order_id} is already {plan.schedule_status}"
            )
        self.kot_scheduler.cancel_order(order_id)
        await self.delivery_slots.release_order(order_id)
        if plan.planned_pool_id and plan.planned_pool_id in self.scheduled_pools:
            members = self.scheduled_pools[plan.planned_pool_id]
            if order_id in members:
                members.remove(order_id)
        updated = plan.model_copy(
            update={
                "schedule_status": "CANCELLED",
                "revision": plan.revision + 1,
            }
        )
        self.plans[order_id] = updated
        return updated

    def reset(self) -> None:
        self.kitchen_capacity.reset()
        self.delivery_slots.reset()
        self.kot_scheduler.reset()
        self.plans.clear()
        self._order_coords.clear()
        self.scheduled_pools.clear()
