from __future__ import annotations
import secrets

import asyncio
from dataclasses import dataclass, field
from datetime import datetime, timedelta, tzinfo
from typing import Any, Optional
import uuid

from agents.routing_provider import OSRMRoutingProvider
from config import IST_TZ
from core.clustering import ClusteringConfig
from core.cost_model import CostModelConfig
from core.delivery_slots import DeliverySlotConflictError
from core.dispatcher import AlgorithmDispatcher, DispatchOutcome
from core.dispatch_scheduler import RiderDispatchSnapshot
from core.dynamic_eta import DynamicETAConfig, DynamicETAEngine
from core.environment_manager import EnvironmentManager
from core.geography import compute_bearing, haversine_km
from core.graph import DirectedWeightedGraph
from core.graph_builder import GraphBuilder
from core.heuristics import (
    DEFAULT_UPPER_BOUND_SPEED_KMH,
    classify_simulation_dish_defaults,
    evaluate_order_freshness,
)
from core.kitchen_capacity import KitchenCapacityError
from core.pool_manager import PoolManager, PoolStatus
from core.pooling import PoolingEngine, RiderCandidateState
from core.prep_time import PrepTimeEstimator
from core.rerouting import DynamicReroutingEngine, ReroutingConfig
from core.review_integrity import ReviewIntegrityGuard
from core.reviews import build_restaurant_branch_id, normalize_food_name, normalize_restaurant_slug
from core.rider_assignment import RiderAssignmentEngine
from core.route_optimizer import (
    MultiStopRouteOptimizer,
    StopOrderSpec,
    reconstruct_multi_stop_geometry,
)
from core.timely_ordering import (
    ImpossibleScheduleError,
    SchedulingConflictError,
    TimelyOrderingConfig,
    TimelyOrderingEngine,
)
from database.review_repository import ReviewRepository
from database.scheduled_order_repository import ScheduledOrderRepository
from models.intelligence import FoodIntelligenceResult, PrepTimeEstimate
from models.responses import AlgorithmMode, OrderState, RiderState
from models.reviews import OrderTelemetryRecord
from models.scheduling import DeliveryPrediction, ScheduledOrderPlan
from sim.fixtures import build_interpolated_route, resolve_demo_fixture_route

DEFAULT_BASE_SPEED_KMH = 24.0
DEFAULT_BUFFER_MINS = 2.0
DEFAULT_APPROACH_MINS = 1.0
MAX_POOL_SIZE = 3


class NotFoundError(Exception):
    """Raised when a requested rider_id or order_id does not exist."""


class ConflictError(Exception):
    """Raised on stale route_version or invalid state transitions."""


class ValidationDomainError(Exception):
    """Raised when domain-level input constraints fail."""

    def __init__(self, message: str, alternative_slots: Optional[list[str]] = None) -> None:
        super().__init__(message)
        self.alternative_slots = alternative_slots or []


class CapacityConflictError(ConflictError):
    """Raised when a kitchen or delivery slot is exhausted, carrying alternatives."""

    def __init__(self, message: str, alternative_slots: Optional[list[str]] = None) -> None:
        super().__init__(message)
        self.alternative_slots = alternative_slots or []


def _compute_segment_metrics(
    route_coords: list[list[float]],
    segment_distances_m: Optional[list[float]] = None,
    segment_durations_s: Optional[list[float]] = None,
) -> tuple[list[float], list[float]]:
    expected = len(route_coords) - 1
    if (
        segment_distances_m is not None
        and segment_durations_s is not None
        and len(segment_distances_m) == expected
        and len(segment_durations_s) == expected
    ):
        return [float(d) for d in segment_distances_m], [float(t) for t in segment_durations_s]

    dists_m = [
        round(
            haversine_km(
                route_coords[i][0],
                route_coords[i][1],
                route_coords[i + 1][0],
                route_coords[i + 1][1],
            )
            * 1000.0,
            2,
        )
        for i in range(expected)
    ]
    durs_s = [round(d / (DEFAULT_BASE_SPEED_KMH / 3.6), 2) for d in dists_m]
    return dists_m, durs_s


@dataclass
class OrderRecord:
    order_id: str
    restaurant: str
    food_item: str
    location: str
    state: OrderState
    route_coords: list[list[float]]
    segment_distances_m: list[float]
    segment_durations_s: list[float]
    created_at: datetime
    kot_trigger_dt: datetime
    target_time: Optional[datetime]
    kot_fired: bool
    kpt_total_mins: float
    kpt_remaining_mins: float
    freshness_limit_mins: float
    freshness_remaining_mins: float
    handover_remaining_mins: float = 0.0
    rider_id: Optional[str] = None
    live_eta_mins: float = 0.0
    g_cost: float = 0.0
    h_cost: float = 0.0
    is_pooled: bool = False
    executed_algorithm: str = "A_STAR"
    picked_up: bool = False
    food_ready_dt: Optional[datetime] = None
    picked_up_dt: Optional[datetime] = None
    delivered_dt: Optional[datetime] = None
    cancelled_dt: Optional[datetime] = None
    pool_id: Optional[str] = None
    freshness_violated: bool = False
    food_intelligence: Optional[FoodIntelligenceResult] = None
    prep_time_estimate: Optional[PrepTimeEstimate] = None
    delay_minutes_applied: float = 0.0
    restaurant_branch_id: str = ""
    live_pulse_score: Optional[float] = None
    review_tags: list[str] = field(default_factory=list)
    initial_live_eta_mins: float = 0.0
    pooling_delay_mins: float = 0.0
    review_token: Optional[str] = None
    customer_session_id: Optional[str] = None
    allow_pool: bool = True
    order_uid: str = field(default_factory=lambda: uuid.uuid4().hex)
    schedule_plan: Optional[ScheduledOrderPlan] = None
    delivery_prediction: Optional[DeliveryPrediction] = None
    initial_traffic_multipliers: list[float] = field(default_factory=list)
    weather_uncertainty_factor: float = 0.0
    restaurant_id: Optional[str] = None
    menu_item_id: Optional[str] = None
    location_id: Optional[str] = None
    campus_zone_id: Optional[str] = None
    price_inr: Optional[float] = None
    dietary_type: Optional[str] = None

    def cancellation_metadata(self, sim_clock: Optional[datetime] = None) -> dict[str, Any]:
        deadline_iso = self.kot_trigger_dt.isoformat() if self.target_time is not None else None
        if self.state == OrderState.CANCELLED:
            return {
                "cancelled_at": self.cancelled_dt.isoformat() if self.cancelled_dt else None,
                "can_cancel": False,
                "cancellation_deadline": deadline_iso,
                "cancellation_block_reason": "Order already cancelled",
            }
        if self.target_time is None:
            return {
                "cancelled_at": None,
                "can_cancel": False,
                "cancellation_deadline": None,
                "cancellation_block_reason": "Immediate orders cannot be cancelled",
            }
        if self.state != OrderState.SCHEDULED_HOLD or self.kot_fired:
            return {
                "cancelled_at": None,
                "can_cancel": False,
                "cancellation_deadline": deadline_iso,
                "cancellation_block_reason": "Kitchen preparation already started",
            }
        if sim_clock is not None and sim_clock >= self.kot_trigger_dt:
            return {
                "cancelled_at": None,
                "can_cancel": False,
                "cancellation_deadline": deadline_iso,
                "cancellation_block_reason": "Cancellation deadline passed",
            }
        return {
            "cancelled_at": None,
            "can_cancel": True,
            "cancellation_deadline": deadline_iso,
            "cancellation_block_reason": None,
        }

    def to_dict(self, sim_clock: Optional[datetime] = None) -> dict[str, Any]:
        cancel_meta = self.cancellation_metadata(sim_clock)
        return {
            "order_id": self.order_id,
            "rider_id": self.rider_id,
            "restaurant": self.restaurant,
            "food_item": self.food_item,
            "location": self.location,
            "restaurant_coords": list(self.route_coords[0]),
            "drop_coords": list(self.route_coords[-1]),
            "state": self.state.value,
            "created_at": self.created_at.isoformat(),
            "target_time": self.target_time.isoformat() if self.target_time else None,
            "kot_trigger_time": self.kot_trigger_dt.isoformat(),
            "kot_fired": self.kot_fired,
            "kpt_remaining_mins": round(self.kpt_remaining_mins, 2),
            "live_eta_mins": round(self.live_eta_mins, 2),
            "freshness_limit_mins": round(self.freshness_limit_mins, 2),
            "freshness_remaining_mins": round(self.freshness_remaining_mins, 2),
            "live_pulse_score": (
                round(self.live_pulse_score, 2)
                if self.live_pulse_score is not None
                else None
            ),
            "review_tags": list(self.review_tags),
            "is_pooled": self.is_pooled,
            **cancel_meta,
        }


@dataclass
class RiderRecord:
    rider_id: str
    lat: float
    lon: float
    bearing: float = 0.0
    speed_kmh: float = DEFAULT_BASE_SPEED_KMH
    state: RiderState = RiderState.IDLE
    route_version: int = 0
    route_coords: list[list[float]] = field(default_factory=list)
    segment_distances_m: list[float] = field(default_factory=list)
    segment_durations_s: list[float] = field(default_factory=list)
    segment_traffic_multipliers: list[float] = field(default_factory=list)
    current_segment_idx: int = 0
    segment_progress: float = 0.0
    pooled_order_ids: list[str] = field(default_factory=list)
    live_eta_mins: float = 0.0
    g_cost: float = 0.0
    h_cost: float = 0.0
    pickup_approach_mins: float = 0.0
    active_graph: Optional[DirectedWeightedGraph] = None
    graph_node_path: list[str] = field(default_factory=list)
    executed_algorithm: str = "A_STAR"
    carrying_capacity: int = MAX_POOL_SIZE
    stop_schedule: list[dict[str, Any]] = field(default_factory=list)
    next_stop_idx: int = 0

    def to_dict(self) -> dict[str, Any]:
        return {
            "rider_id": self.rider_id,
            "lat": round(self.lat, 6),
            "lon": round(self.lon, 6),
            "bearing": round(self.bearing, 2) % 360.0,
            "speed_kmh": round(self.speed_kmh, 2),
            "state": self.state.value,
            "route_version": self.route_version,
            "route_coords": [list(pt) for pt in self.route_coords],
            "segment_traffic_multipliers": [
                round(m, 2) for m in self.segment_traffic_multipliers
            ],
            "current_segment_idx": self.current_segment_idx,
            "segment_progress": round(self.segment_progress, 4),
            "pooled_order_ids": list(self.pooled_order_ids),
            "live_eta_mins": round(self.live_eta_mins, 2),
            "g_cost": round(self.g_cost, 3),
            "h_cost": round(self.h_cost, 3),
        }


class SimulationEngine:
    """
    Async-safe discrete-time campus delivery state machine (Phase 4: Multi-Order Pooling).

    Integrates:
    - Phase 3 AlgorithmDispatcher (A* / GBFS + Dijkstra baseline)
    - Phase 4 Clustering, CostModel, PoolManager, MultiStopRouteOptimizer,
      PoolingEngine, and RiderAssignmentEngine
    - Multi-pickup / multi-dropoff stop schedules with individual order completion & ETAs.
    """

    def __init__(
        self,
        time_scale: float = 10.0,
        demo_mode: bool = False,
        timezone: tzinfo = IST_TZ,
        gbfs_order_threshold: int = 4,
        upper_bound_speed_kmh: float = DEFAULT_UPPER_BOUND_SPEED_KMH,
        road_graph: Optional[DirectedWeightedGraph] = None,
        routing_provider: Optional[OSRMRoutingProvider] = None,
        max_rider_capacity: int = MAX_POOL_SIZE,
        review_repository: Optional[ReviewRepository] = None,
        review_integrity: Optional[ReviewIntegrityGuard] = None,
        timely_ordering: Optional[TimelyOrderingEngine] = None,
        schedule_repository: Optional[ScheduledOrderRepository] = None,
        timely_config: Optional[TimelyOrderingConfig] = None,
        environment_manager: Optional[EnvironmentManager] = None,
        rerouting_config: Optional[ReroutingConfig] = None,
    ) -> None:
        self.time_scale = time_scale
        self.demo_mode = demo_mode
        self.timezone = timezone
        self.upper_bound_speed_kmh = upper_bound_speed_kmh
        self.max_rider_capacity = max_rider_capacity
        self.routing_provider = routing_provider
        self.review_repository = review_repository
        self.review_integrity = review_integrity
        self.schedule_repository = schedule_repository
        self.environment_manager = environment_manager
        self._pending_telemetry: list[OrderTelemetryRecord] = []
        self._pending_schedule_upserts: list[tuple[ScheduledOrderPlan, str]] = []
        self._pending_kot_events: list[tuple[str, str, str]] = []
        self._pending_slot_releases: list[str] = []

        t_cfg = timely_config or TimelyOrderingConfig()
        self.timely_ordering = timely_ordering or TimelyOrderingEngine(
            config=t_cfg,
            eta_engine=DynamicETAEngine(
                DynamicETAConfig(
                    handover_buffer_mins=t_cfg.handover_buffer_mins,
                    upper_bound_speed_kmh=upper_bound_speed_kmh,
                )
            ),
        )
        self.dispatcher = AlgorithmDispatcher(
            gbfs_order_threshold=gbfs_order_threshold,
            upper_bound_speed_kmh=upper_bound_speed_kmh,
        )
        self.rerouting_engine = DynamicReroutingEngine(
            dispatcher=self.dispatcher,
            config=rerouting_config or ReroutingConfig(cooldown_seconds=0.0, min_improvement_percent=0.0),
        )
        self.road_graph = road_graph
        self.pool_manager = PoolManager()
        self.prep_time_estimator = PrepTimeEstimator()
        self.route_optimizer = MultiStopRouteOptimizer(
            routing_provider=routing_provider,
            gbfs_order_threshold=gbfs_order_threshold,
            upper_bound_speed_kmh=upper_bound_speed_kmh,
        )
        self.pooling_engine = PoolingEngine(
            route_optimizer=self.route_optimizer,
            clustering_config=ClusteringConfig(),
            cost_config=CostModelConfig(),
            max_capacity=max_rider_capacity,
        )
        self.rider_assignment = RiderAssignmentEngine(
            pooling_engine=self.pooling_engine,
            pool_manager=self.pool_manager,
        )

        self.lock = asyncio.Lock()
        self.running: bool = True
        self.sim_clock: datetime = datetime.now(self.timezone)
        self.active_algorithm: AlgorithmMode = AlgorithmMode.A_STAR
        self.orders: dict[str, OrderRecord] = {}
        self.riders: dict[str, RiderRecord] = {}
        self._order_seq = 100
        self._rider_seq = 0
        self._seed_initial_riders()

    def _seed_initial_riders(self) -> None:
        for _ in range(2):
            self._create_rider(17.5205, 78.6312)

    def _create_rider(self, lat: float, lon: float) -> RiderRecord:
        self._rider_seq += 1
        rider_id = f"R{self._rider_seq}"
        rider = RiderRecord(
            rider_id=rider_id,
            lat=lat,
            lon=lon,
            carrying_capacity=self.max_rider_capacity,
        )
        self.riders[rider_id] = rider
        return rider

    def _active_order_count(self) -> int:
        return sum(
            1
            for order in self.orders.values()
            if order.state not in (OrderState.DELIVERED, OrderState.CANCELLED)
        )

    def _update_active_algorithm(self) -> AlgorithmMode:
        self.active_algorithm = self.dispatcher.select_algorithm(self._active_order_count())
        return self.active_algorithm

    def _compute_kot_trigger(
        self,
        target_dt: datetime,
        kpt_mins: float,
        transit_mins: float,
        buffer_mins: Optional[float] = None,
        approach_mins: float = 1.0,
    ) -> datetime:
        """Reverse-schedule KOT trigger via Timely Ordering KOTScheduler."""
        calc = self.timely_ordering.kot_scheduler.calculate_schedule(
            target_time=target_dt,
            kpt_mins=kpt_mins,
            transit_mins=transit_mins,
            approach_mins=approach_mins,
            operational_buffer_mins=buffer_mins,
        )
        return calc.kot_trigger_time

    def _build_dispatch_snapshots(self) -> list[RiderDispatchSnapshot]:
        snapshots: list[RiderDispatchSnapshot] = []
        for r in self.riders.values():
            free_dt = self.sim_clock + timedelta(minutes=max(0.0, r.live_eta_mins))
            snapshots.append(
                RiderDispatchSnapshot(
                    rider_id=r.rider_id,
                    lat=r.lat,
                    lon=r.lon,
                    is_idle=(r.state == RiderState.IDLE),
                    current_free_time=(self.sim_clock if r.state == RiderState.IDLE else free_dt),
                    active_orders_count=len(r.pooled_order_ids),
                    carrying_capacity=r.carrying_capacity,
                )
            )
        return snapshots

    async def _flush_schedule_persistence(self) -> None:
        for rel_oid in list(self._pending_slot_releases):
            try:
                await self.timely_ordering.delivery_slots.release_order(rel_oid)
            except Exception:
                pass
        self._pending_slot_releases.clear()

        if self.schedule_repository is None or not self.timely_ordering.config.persistence_enabled:
            self._pending_schedule_upserts.clear()
            self._pending_kot_events.clear()
            return

        upserts = list(self._pending_schedule_upserts)
        kots = list(self._pending_kot_events)
        self._pending_schedule_upserts.clear()
        self._pending_kot_events.clear()

        for plan, reason in upserts:
            try:
                await self.schedule_repository.upsert_plan(plan, reason=reason)
            except Exception:
                pass
        for oid, fired_at, slot_key in kots:
            try:
                await self.schedule_repository.record_kot_fired_once(oid, fired_at, slot_key)
            except Exception:
                pass

    def _find_nearest_graph_node(
        self, graph: DirectedWeightedGraph, lat: float, lon: float, max_km: float = 1.0
    ) -> Optional[str]:
        best_id: Optional[str] = None
        best_dist = float("inf")
        for nid, node in graph.nodes.items():
            d = haversine_km(lat, lon, node.lat, node.lon)
            if d < best_dist:
                best_dist = d
                best_id = nid
        if best_id is not None and best_dist <= max_km:
            return best_id
        return None

    def _plan_route_on_graph(
        self,
        route_coords: list[list[float]],
        seg_dists_m: list[float],
        seg_durs_s: list[float],
        freshness_deadline_mins: Optional[float] = None,
    ) -> tuple[
        DirectedWeightedGraph,
        list[str],
        list[list[float]],
        list[float],
        list[float],
        list[float],
        DispatchOutcome,
    ]:
        active_count = self._active_order_count()

        if self.road_graph is not None and self.road_graph.nodes:
            s_node = self._find_nearest_graph_node(
                self.road_graph, route_coords[0][0], route_coords[0][1]
            )
            g_node = self._find_nearest_graph_node(
                self.road_graph, route_coords[-1][0], route_coords[-1][1]
            )
            if s_node is not None and g_node is not None and s_node != g_node:
                outcome = self.dispatcher.route_with_dispatch(
                    graph=self.road_graph,
                    start_id=s_node,
                    goal_id=g_node,
                    active_zone_orders=active_count,
                    freshness_deadline_mins=freshness_deadline_mins,
                )
                if outcome.search_result.path_found and outcome.search_result.edges:
                    r_coords, r_dists, r_durs, r_mults = (
                        self.road_graph.stitch_edge_geometry(outcome.search_result.edges)
                    )
                    return (
                        self.road_graph,
                        outcome.search_result.node_path,
                        r_coords,
                        r_dists,
                        r_durs,
                        r_mults,
                        outcome,
                    )

        corridor_graph, node_ids = GraphBuilder.build_route_corridor_graph(
            route_coords=route_coords,
            segment_distances_m=seg_dists_m,
            segment_durations_s=seg_durs_s,
        )
        outcome = self.dispatcher.route_with_dispatch(
            graph=corridor_graph,
            start_id=node_ids[0],
            goal_id=node_ids[-1],
            active_zone_orders=active_count,
            freshness_deadline_mins=freshness_deadline_mins,
        )
        if outcome.search_result.path_found and outcome.search_result.edges:
            r_coords, r_dists, r_durs, r_mults = corridor_graph.stitch_edge_geometry(
                outcome.search_result.edges
            )
            return (
                corridor_graph,
                outcome.search_result.node_path,
                r_coords,
                r_dists,
                r_durs,
                r_mults,
                outcome,
            )

        return (
            corridor_graph,
            node_ids,
            route_coords,
            seg_dists_m,
            seg_durs_s,
            [1.0] * len(seg_dists_m),
            outcome,
        )

    def _order_to_stop_spec(self, order: OrderRecord) -> StopOrderSpec:
        ready_dt = order.food_ready_dt or (
            self.sim_clock + timedelta(minutes=order.kpt_remaining_mins)
        )
        return StopOrderSpec(
            order_id=order.order_id,
            restaurant=order.restaurant,
            location=order.location,
            restaurant_coords=list(order.route_coords[0]),
            drop_coords=list(order.route_coords[-1]),
            food_ready_time=ready_dt,
            freshness_limit_mins=order.freshness_limit_mins,
            target_time=order.target_time,
            already_picked_up=order.picked_up,
            actual_pickup_time=order.picked_up_dt,
            already_delivered=(order.state == OrderState.DELIVERED),
            pooling_suitability=(
                order.food_intelligence.pooling_suitability
                if order.food_intelligence is not None
                else "HIGH"
            ),
        )

    def _build_rider_candidate_states(self) -> list[RiderCandidateState]:
        candidates: list[RiderCandidateState] = []
        for rider in self.riders.values():
            if rider.state == RiderState.IDLE or not rider.pooled_order_ids:
                candidates.append(
                    RiderCandidateState(
                        rider_id=rider.rider_id,
                        lat=rider.lat,
                        lon=rider.lon,
                        is_idle=True,
                        carrying_capacity=rider.carrying_capacity,
                        existing_orders=[],
                    )
                )
            else:
                batch_specs = [
                    self._order_to_stop_spec(self.orders[oid])
                    for oid in rider.pooled_order_ids
                    if oid in self.orders
                ]
                candidates.append(
                    RiderCandidateState(
                        rider_id=rider.rider_id,
                        lat=rider.lat,
                        lon=rider.lon,
                        is_idle=False,
                        carrying_capacity=rider.carrying_capacity,
                        existing_orders=batch_specs,
                    )
                )
        return candidates

    def _same_corridor_pair(self, o1: OrderRecord, o2: OrderRecord) -> bool:
        return (
            haversine_km(
                o1.route_coords[0][0], o1.route_coords[0][1],
                o2.route_coords[0][0], o2.route_coords[0][1],
            ) <= 0.05
            and haversine_km(
                o1.route_coords[-1][0], o1.route_coords[-1][1],
                o2.route_coords[-1][0], o2.route_coords[-1][1],
            ) <= 0.05
        )

    async def _assign_or_pool_order(self, order: OrderRecord) -> RiderRecord:
        self._update_active_algorithm()
        active_count = self._active_order_count()
        new_spec = self._order_to_stop_spec(order)
        candidates = [
            candidate for candidate in self._build_rider_candidate_states()
            if candidate.is_idle or (order.allow_pool and all(
                self.orders[item.order_id].allow_pool for item in candidate.existing_orders
            ))
        ]

        # Run intelligent pooling + rider assignment (skip geometry reconstruction until needed)
        assignment = await self.rider_assignment.assign_order(
            new_order=new_spec,
            all_riders=candidates,
            now=self.sim_clock,
            active_zone_orders=active_count,
            create_rider_coords=list(order.route_coords[0]),
            reconstruct_geometry=False,
        )

        if assignment.mode == "POOLED" and assignment.rider_id is not None:
            rider = self.riders[assignment.rider_id]
            existing_orders = [
                self.orders[oid] for oid in rider.pooled_order_ids if oid in self.orders
            ]
            combined_orders = existing_orders + [order]
            rider.pooled_order_ids.append(order.order_id)
            order.rider_id = rider.rider_id
            order.pool_id = assignment.pool_record.pool_id if assignment.pool_record else None
            order.executed_algorithm = assignment.plan.executed_algorithm
            rider.executed_algorithm = assignment.plan.executed_algorithm

            for oid in rider.pooled_order_ids:
                self.orders[oid].is_pooled = True
                if order.pool_id:
                    self.orders[oid].pool_id = order.pool_id

            # If rider is still at pickup on same corridor, preserve exact OSRM corridor geometry
            all_same_corridor = all(self._same_corridor_pair(order, ex) for ex in existing_orders)
            if (
                rider.state in (RiderState.EN_ROUTE_TO_PICKUP, RiderState.RIDER_WAITING_AT_RESTAURANT)
                and all_same_corridor
            ):
                end_seg = len(rider.route_coords) - 1
                rider.stop_schedule = [
                    {
                        "order_id": o.order_id,
                        "action": "PICKUP",
                        "coords": list(o.route_coords[0]),
                        "label": o.restaurant,
                        "end_seg_idx": 0,
                        "completed": o.picked_up,
                    }
                    for o in combined_orders
                ] + [
                    {
                        "order_id": o.order_id,
                        "action": "DROP",
                        "coords": list(o.route_coords[-1]),
                        "label": o.location,
                        "end_seg_idx": end_seg,
                        "completed": False,
                    }
                    for o in combined_orders
                ]
                if rider.pickup_approach_mins <= 0.0 and order.kpt_remaining_mins > 0.0:
                    order.state = OrderState.RIDER_WAITING_AT_RESTAURANT
                return rider

            # Multi-pickup / multi-drop or mid-route insertion: reconstruct geometry without teleporting
            anchor_coord = [rider.lat, rider.lon]
            r_coords, r_dists, r_durs, boundaries = await reconstruct_multi_stop_geometry(
                rider_start_coords=anchor_coord,
                stop_sequence=assignment.plan.stop_sequence,
                routing_provider=self.routing_provider,
            )

            if rider.state == RiderState.OUT_FOR_DELIVERY and rider.route_coords:
                # Preserve already-travelled prefix up to current_segment_idx without teleporting
                prefix_end = min(rider.current_segment_idx, len(rider.route_coords) - 1)
                prefix_coords = [list(pt) for pt in rider.route_coords[: prefix_end + 1]]
                prefix_dists = list(rider.segment_distances_m[:prefix_end])
                prefix_durs = list(rider.segment_durations_s[:prefix_end])
                prefix_mults = list(rider.segment_traffic_multipliers[:prefix_end])

                # Bridge current segment coordinate -> new anchor
                bridge_dist = round(
                    haversine_km(
                        prefix_coords[-1][0], prefix_coords[-1][1], r_coords[0][0], r_coords[0][1]
                    ) * 1000.0,
                    2,
                )
                bridge_dur = round(bridge_dist / (DEFAULT_BASE_SPEED_KMH / 3.6), 2)
                if bridge_dist > 1.0:
                    prefix_coords.append(list(r_coords[0]))
                    prefix_dists.append(bridge_dist)
                    prefix_durs.append(bridge_dur)
                    prefix_mults.append(1.0)

                offset = len(prefix_coords) - 1
                rider.route_coords = prefix_coords + r_coords[1:]
                rider.segment_distances_m = prefix_dists + r_dists
                rider.segment_durations_s = prefix_durs + r_durs
                rider.segment_traffic_multipliers = prefix_mults + ([1.0] * len(r_dists))
                adjusted_boundaries = [b + offset for b in boundaries]
                rider.current_segment_idx = prefix_end
                rider.segment_progress = 0.0
            else:
                rider.route_coords = r_coords
                rider.segment_distances_m = r_dists
                rider.segment_durations_s = r_durs
                rider.segment_traffic_multipliers = [1.0] * len(r_dists)
                adjusted_boundaries = boundaries
                rider.current_segment_idx = 0
                rider.segment_progress = 0.0

            rider.route_version += 1
            completed_prefix = [
                stop for stop in rider.stop_schedule if stop.get("completed")
            ]
            new_pending_stops = [
                {
                    "order_id": stop["order_id"],
                    "action": stop["action"],
                    "coords": list(stop["coords"]),
                    "label": stop["label"],
                    "end_seg_idx": adjusted_boundaries[idx],
                    "completed": False,
                }
                for idx, stop in enumerate(assignment.plan.stop_sequence)
            ]
            rider.stop_schedule = completed_prefix + new_pending_stops
            rider.next_stop_idx = len(completed_prefix)
            rider.active_graph = None
            rider.graph_node_path = []

            if rider.pickup_approach_mins <= 0.0 and order.kpt_remaining_mins > 0.0:
                if rider.state != RiderState.OUT_FOR_DELIVERY:
                    order.state = OrderState.RIDER_WAITING_AT_RESTAURANT
            return rider

        # Dedicated rider assignment (IDLE_RIDER or NEW_RIDER)
        chosen_rider: Optional[RiderRecord] = None
        if assignment.rider_id and assignment.rider_id in self.riders:
            cand = self.riders[assignment.rider_id]
            if cand.state == RiderState.IDLE and not cand.pooled_order_ids:
                chosen_rider = cand

        if chosen_rider is None:
            for r in self.riders.values():
                if r.state == RiderState.IDLE and not r.pooled_order_ids:
                    chosen_rider = r
                    break

        if chosen_rider is None:
            start_pt = order.route_coords[0]
            chosen_rider = self._create_rider(start_pt[0], start_pt[1])

        graph, node_path, r_coords, r_dists, r_durs, r_mults, outcome = (
            self._plan_route_on_graph(
                route_coords=order.route_coords,
                seg_dists_m=order.segment_distances_m,
                seg_durs_s=order.segment_durations_s,
                freshness_deadline_mins=order.freshness_limit_mins,
            )
        )

        order.route_coords = r_coords
        order.segment_distances_m = r_dists
        order.segment_durations_s = r_durs
        order.executed_algorithm = outcome.executed_algorithm
        order.pool_id = assignment.pool_record.pool_id if assignment.pool_record else None
        if assignment.pool_record is not None:
            assignment.pool_record.rider_id = chosen_rider.rider_id

        end_seg = len(r_coords) - 1
        chosen_rider.active_graph = graph
        chosen_rider.graph_node_path = node_path
        chosen_rider.executed_algorithm = outcome.executed_algorithm
        chosen_rider.pooled_order_ids = [order.order_id]
        chosen_rider.route_coords = [list(pt) for pt in r_coords]
        chosen_rider.segment_distances_m = list(r_dists)
        chosen_rider.segment_durations_s = list(r_durs)
        chosen_rider.route_version += 1
        chosen_rider.current_segment_idx = 0
        chosen_rider.segment_progress = 0.0
        merged_mults = list(r_mults)
        if (
            order.initial_traffic_multipliers
            and len(order.initial_traffic_multipliers) == len(merged_mults)
        ):
            merged_mults = [
                max(float(a), float(b))
                for a, b in zip(merged_mults, order.initial_traffic_multipliers)
            ]
            if graph is not None and node_path:
                EnvironmentManager.apply_to_graph(graph, node_path, merged_mults)
        chosen_rider.segment_traffic_multipliers = merged_mults
        chosen_rider.lat = chosen_rider.route_coords[0][0]
        chosen_rider.lon = chosen_rider.route_coords[0][1]
        chosen_rider.bearing = compute_bearing(
            chosen_rider.route_coords[0][0],
            chosen_rider.route_coords[0][1],
            chosen_rider.route_coords[1][0],
            chosen_rider.route_coords[1][1],
        )
        total_dist_km = sum(chosen_rider.segment_distances_m) / 1000.0
        total_dur_hr = sum(chosen_rider.segment_durations_s) / 3600.0
        chosen_rider.speed_kmh = (
            round(total_dist_km / total_dur_hr, 2) if total_dur_hr > 0 else DEFAULT_BASE_SPEED_KMH
        )
        chosen_rider.state = RiderState.EN_ROUTE_TO_PICKUP
        chosen_rider.pickup_approach_mins = DEFAULT_APPROACH_MINS
        chosen_rider.stop_schedule = [
            {
                "order_id": order.order_id,
                "action": "PICKUP",
                "coords": list(r_coords[0]),
                "label": order.restaurant,
                "end_seg_idx": 0,
                "completed": False,
            },
            {
                "order_id": order.order_id,
                "action": "DROP",
                "coords": list(r_coords[-1]),
                "label": order.location,
                "end_seg_idx": end_seg,
                "completed": False,
            },
        ]
        chosen_rider.next_stop_idx = 0
        order.rider_id = chosen_rider.rider_id
        order.is_pooled = False
        return chosen_rider

    def _order_drop_seg_idx(self, order: OrderRecord, rider: Optional[RiderRecord]) -> int:
        if rider is not None and rider.stop_schedule:
            for stop in rider.stop_schedule:
                if stop["order_id"] == order.order_id and stop["action"] == "DROP":
                    return min(int(stop["end_seg_idx"]), len(rider.segment_durations_s))
        return len(order.segment_durations_s)

    def _calculate_piecewise_eta(
        self, order: OrderRecord, rider: Optional[RiderRecord]
    ) -> tuple[float, float, float]:
        extra_pickup_wait_mins = 0.0
        if rider is not None and rider.stop_schedule:
            for stop in rider.stop_schedule[rider.next_stop_idx :]:
                if stop["order_id"] == order.order_id and stop["action"] == "DROP":
                    break
                if stop["action"] == "PICKUP" and not stop.get("completed"):
                    p_order = self.orders.get(stop["order_id"])
                    if p_order and p_order.kpt_remaining_mins > extra_pickup_wait_mins:
                        extra_pickup_wait_mins = p_order.kpt_remaining_mins

        if order.state == OrderState.CANCELLED:
            return 0.0, 0.0, 0.0
        transit_base = sum(order.segment_durations_s) / 60.0
        weather_unc_mins = round(transit_base * order.weather_uncertainty_factor, 2)
        breakdown = self.timely_ordering.eta_engine.compute_order_eta(
            order_id=order.order_id,
            order_state=order.state,
            order_route_coords=order.route_coords,
            order_seg_durations_s=order.segment_durations_s,
            kpt_remaining_mins=order.kpt_remaining_mins,
            kot_trigger_dt=order.kot_trigger_dt,
            sim_clock=self.sim_clock,
            rider_state=rider.state if rider is not None else None,
            rider_lat=rider.lat if rider is not None else None,
            rider_lon=rider.lon if rider is not None else None,
            rider_route_coords=rider.route_coords if rider is not None else None,
            rider_seg_durations_s=rider.segment_durations_s if rider is not None else None,
            rider_seg_multipliers=rider.segment_traffic_multipliers if rider is not None else None,
            rider_current_seg_idx=rider.current_segment_idx if rider is not None else 0,
            rider_segment_progress=rider.segment_progress if rider is not None else 0.0,
            rider_pickup_approach_mins=(
                rider.pickup_approach_mins
                if rider is not None
                else self.timely_ordering.eta_engine.config.default_approach_mins
            ),
            rider_stop_schedule=rider.stop_schedule if rider is not None else None,
            rider_next_stop_idx=rider.next_stop_idx if rider is not None else 0,
            extra_pickup_wait_mins=extra_pickup_wait_mins,
            weather_uncertainty_mins=weather_unc_mins,
        )
        handover_cfg = self.timely_ordering.eta_engine.config.handover_buffer_mins
        live_eta = breakdown.live_eta_mins
        if order.state == OrderState.OUT_FOR_DELIVERY and order.handover_remaining_mins < handover_cfg:
            live_eta = max(0.0, round(live_eta - (handover_cfg - order.handover_remaining_mins), 2))
        return live_eta, breakdown.g_cost_mins, breakdown.h_cost_mins

    def _refresh_all_metrics(self) -> None:
        for order in self.orders.values():
            rider = self.riders.get(order.rider_id) if order.rider_id else None
            live_eta, g_cost, h_cost = self._calculate_piecewise_eta(order, rider)
            order.live_eta_mins = live_eta
            order.g_cost = g_cost
            order.h_cost = h_cost

            min_kpt = (
                order.prep_time_estimate.minimum_kpt_mins
                if order.prep_time_estimate is not None
                else (order.schedule_plan.min_kpt_mins if order.schedule_plan else max(1.0, order.kpt_total_mins - 2.0))
            )
            max_kpt = (
                order.prep_time_estimate.maximum_kpt_mins
                if order.prep_time_estimate is not None
                else (order.schedule_plan.max_kpt_mins if order.schedule_plan else order.kpt_total_mins + 4.0)
            )
            transit_mins = sum(order.segment_durations_s) / 60.0
            traffic_mult = (
                max(rider.segment_traffic_multipliers)
                if rider is not None and rider.segment_traffic_multipliers
                else 1.0
            )
            order.delivery_prediction = self.timely_ordering.predictor.predict(
                order_id=order.order_id,
                state=order.state,
                sim_clock=self.sim_clock,
                live_eta_mins=live_eta,
                target_time=order.target_time,
                min_kpt_mins=min_kpt,
                max_kpt_mins=max_kpt,
                transit_mins=transit_mins,
                traffic_factor=traffic_mult,
                delivered_dt=order.delivered_dt,
            )

        for rider in self.riders.values():
            if rider.state == RiderState.IDLE or not rider.pooled_order_ids:
                rider.live_eta_mins = 0.0
                rider.g_cost = 0.0
                rider.h_cost = 0.0
                continue
            active_batch = [
                self.orders[oid]
                for oid in rider.pooled_order_ids
                if oid in self.orders
                and self.orders[oid].state not in (OrderState.DELIVERED, OrderState.CANCELLED)
            ]
            if active_batch:
                rider.live_eta_mins = max(o.live_eta_mins for o in active_batch)
                rider.g_cost = max(o.g_cost for o in active_batch)
                rider.h_cost = max(o.h_cost for o in active_batch)
            else:
                rider.live_eta_mins = 0.0
                rider.g_cost = 0.0
                rider.h_cost = 0.0

    def _resolve_order_geometry_and_defaults(
        self,
        restaurant: str,
        food_item: str,
        location: str,
        restaurant_coords: Optional[list[float]],
        drop_coords: Optional[list[float]],
        route_coords: Optional[list[list[float]]],
        kpt_mins: Optional[float],
        freshness_limit_mins: Optional[float],
    ) -> tuple[list[list[float]], float, float]:
        est_kpt, est_fresh = classify_simulation_dish_defaults(food_item)
        if route_coords is not None:
            resolved_route = [list(pt) for pt in route_coords]
        elif restaurant_coords is not None and drop_coords is not None:
            resolved_route = build_interpolated_route(restaurant_coords, drop_coords, steps=4)
        elif self.demo_mode:
            resolved_route, est_kpt, est_fresh = resolve_demo_fixture_route(
                restaurant, location, food_item
            )
        else:
            raise ValidationDomainError(
                "Grounded route_coords are required when OFFLINE_DEMO_MODE is disabled"
            )

        resolved_kpt = kpt_mins if kpt_mins is not None else est_kpt
        resolved_freshness = (
            freshness_limit_mins if freshness_limit_mins is not None else est_fresh
        )
        return resolved_route, resolved_kpt, resolved_freshness

    async def create_order(
        self,
        restaurant: str,
        food_item: str,
        location: str,
        target_time: Optional[datetime] = None,
        restaurant_coords: Optional[list[float]] = None,
        drop_coords: Optional[list[float]] = None,
        route_coords: Optional[list[list[float]]] = None,
        segment_distances_m: Optional[list[float]] = None,
        segment_durations_s: Optional[list[float]] = None,
        kpt_mins: Optional[float] = None,
        freshness_limit_mins: Optional[float] = None,
        buffer_mins: Optional[float] = None,
        food_intelligence: Optional[FoodIntelligenceResult] = None,
        prep_time_estimate: Optional[PrepTimeEstimate] = None,
        restaurant_branch_id: Optional[str] = None,
        live_pulse_score: Optional[float] = None,
        review_tags: Optional[list[str]] = None,
        initial_traffic_multipliers: Optional[list[float]] = None,
        weather_uncertainty_factor: float = 0.0,
        customer_session_id: Optional[str] = None,
        customer_checkout: bool = False,
        allow_pool: bool = True,
        explicit_order_id: Optional[str] = None,
    ) -> dict[str, Any]:
        async with self.lock:
            resolved_route, resolved_kpt, resolved_freshness = (
                self._resolve_order_geometry_and_defaults(
                    restaurant=restaurant,
                    food_item=food_item,
                    location=location,
                    restaurant_coords=restaurant_coords,
                    drop_coords=drop_coords,
                    route_coords=route_coords,
                    kpt_mins=kpt_mins,
                    freshness_limit_mins=freshness_limit_mins,
                )
            )
            seg_dists_m, seg_durs_s = _compute_segment_metrics(
                resolved_route, segment_distances_m, segment_durations_s
            )
            env_mults = (
                list(initial_traffic_multipliers)
                if initial_traffic_multipliers and len(initial_traffic_multipliers) == len(seg_durs_s)
                else [1.0] * len(seg_durs_s)
            )

            target_dt: Optional[datetime] = None
            if target_time is not None:
                target_dt = target_time.astimezone(self.timezone)

            self._order_seq += 1
            if explicit_order_id:
                order_id = explicit_order_id
            else:
                order_id = "ORD_" + secrets.token_hex(12) if customer_checkout else f"ORD_{self._order_seq}"

            transit_mins = (
                sum(seg_durs_s[i] * max(1.0, env_mults[i]) for i in range(len(seg_durs_s)))
                / 60.0
            )
            branch_id = restaurant_branch_id or build_restaurant_branch_id(
                restaurant_name=restaurant,
                coords=list(resolved_route[0]),
            )
            min_kpt = (
                prep_time_estimate.minimum_kpt_mins
                if prep_time_estimate is not None
                else max(1.0, resolved_kpt - 2.0)
            )
            max_kpt = (
                prep_time_estimate.maximum_kpt_mins
                if prep_time_estimate is not None
                else max(resolved_kpt, resolved_kpt + 4.0)
            )
            provenance = (
                food_intelligence.data_source
                if food_intelligence is not None
                else "RULE_BASED_ESTIMATE"
            )

            try:
                plan = await self.timely_ordering.register_order_schedule(
                    order_id=order_id,
                    restaurant=restaurant,
                    restaurant_branch_id=branch_id,
                    food_item=food_item,
                    location=location,
                    sim_now=self.sim_clock,
                    target_dt=target_dt,
                    kpt_mins=max(0.0, resolved_kpt),
                    min_kpt_mins=min_kpt,
                    max_kpt_mins=max_kpt,
                    prep_provenance=provenance,
                    transit_mins=transit_mins,
                    freshness_limit_mins=resolved_freshness,
                    restaurant_coords=list(resolved_route[0]),
                    drop_coords=list(resolved_route[-1]),
                    riders=self._build_dispatch_snapshots(),
                    buffer_mins=buffer_mins,
                )
            except ImpossibleScheduleError as exc:
                self._order_seq -= 1
                raise ValidationDomainError(
                    str(exc), alternative_slots=exc.alternative_slots
                ) from exc
            except (KitchenCapacityError, DeliverySlotConflictError) as exc:
                self._order_seq -= 1
                raise CapacityConflictError(
                    str(exc), alternative_slots=exc.alternative_slots
                ) from exc

            kot_trigger_dt = datetime.fromisoformat(plan.kot_trigger_time)
            should_hold = not plan.kot_fired
            initial_state = (
                OrderState.SCHEDULED_HOLD if should_hold else OrderState.KOT_FIRED_PREPARING
            )

            order = OrderRecord(
                order_id=order_id,
                restaurant=restaurant,
                food_item=food_item,
                location=location,
                state=initial_state,
                route_coords=resolved_route,
                segment_distances_m=seg_dists_m,
                segment_durations_s=seg_durs_s,
                created_at=self.sim_clock,
                kot_trigger_dt=kot_trigger_dt,
                target_time=target_dt,
                kot_fired=not should_hold,
                kpt_total_mins=max(0.0, resolved_kpt),
                kpt_remaining_mins=max(0.0, resolved_kpt),
                freshness_limit_mins=resolved_freshness,
                freshness_remaining_mins=resolved_freshness,
                handover_remaining_mins=max(0.0, float(plan.handover_buffer_mins)),
                food_ready_dt=(self.sim_clock if resolved_kpt <= 0.0 else None),
                executed_algorithm=self._update_active_algorithm().value,
                food_intelligence=(
                    food_intelligence.model_copy(deep=True)
                    if food_intelligence is not None
                    else None
                ),
                prep_time_estimate=(
                    prep_time_estimate.model_copy(deep=True)
                    if prep_time_estimate is not None
                    else None
                ),
                restaurant_branch_id=branch_id,
                live_pulse_score=live_pulse_score,
                review_tags=list(review_tags or []),
                initial_live_eta_mins=round(
                    max(0.0, resolved_kpt + transit_mins + plan.handover_buffer_mins), 2
                ),
                schedule_plan=plan,
                initial_traffic_multipliers=env_mults,
                weather_uncertainty_factor=max(0.0, float(weather_uncertainty_factor)),
                review_token=(
                    self.review_integrity.issue_order_review_token(order_id)
                    if self.review_integrity is not None
                    else None
                ),
                customer_session_id=customer_session_id,
                allow_pool=allow_pool,
            )
            self.orders[order_id] = order

            if initial_state == OrderState.KOT_FIRED_PREPARING:
                await self._assign_or_pool_order(order)
                if order.rider_id and order.schedule_plan is not None:
                    order.schedule_plan = order.schedule_plan.model_copy(
                        update={"assigned_rider_id": order.rider_id}
                    )
                    self.timely_ordering.plans[order_id] = order.schedule_plan
                self._pending_kot_events.append(
                    (order_id, self.sim_clock.isoformat(), plan.kitchen_slot_key)
                )

            if order.schedule_plan is not None:
                self._pending_schedule_upserts.append((order.schedule_plan, "created"))

            self._update_active_algorithm()
            self._refresh_all_metrics()
            result = order.to_dict()

        await self._flush_schedule_persistence()
        return result

    def _complete_stop_and_check_idle(self, rider: RiderRecord, remaining_dt_s: float = 0.0) -> float:
        while rider.next_stop_idx < len(rider.stop_schedule):
            stop = rider.stop_schedule[rider.next_stop_idx]
            if stop.get("completed"):
                rider.next_stop_idx += 1
                continue
            if rider.current_segment_idx < int(stop["end_seg_idx"]):
                break

            oid = stop["order_id"]
            order = self.orders.get(oid)
            if stop["action"] == "PICKUP":
                if order is not None and order.kpt_remaining_mins > 0.0:
                    order.state = OrderState.RIDER_WAITING_AT_RESTAURANT
                    rider.state = RiderState.RIDER_WAITING_AT_RESTAURANT
                    break
                stop["completed"] = True
                if order is not None:
                    order.picked_up = True
                    order.picked_up_dt = self.sim_clock
                    order.state = OrderState.OUT_FOR_DELIVERY
                rider.next_stop_idx += 1
            elif stop["action"] == "DROP":
                if order is not None and order.handover_remaining_mins > 0.0:
                    if remaining_dt_s <= 0.0:
                        break
                    used_s = min(remaining_dt_s, order.handover_remaining_mins * 60.0)
                    order.handover_remaining_mins = max(
                        0.0, order.handover_remaining_mins - (used_s / 60.0)
                    )
                    remaining_dt_s -= used_s
                    if order.handover_remaining_mins > 1e-6:
                        break
                    order.handover_remaining_mins = 0.0
                stop["completed"] = True
                if order is not None:
                    order.state = OrderState.DELIVERED
                    order.delivered_dt = self.sim_clock
                    if order.freshness_remaining_mins <= 0.0:
                        order.freshness_violated = True
                    self._on_order_delivered(order)
                rider.next_stop_idx += 1

        if rider.stop_schedule and rider.next_stop_idx >= len(rider.stop_schedule):
            pool = self.pool_manager.get_pool_for_rider(rider.rider_id)
            if pool is not None:
                self.pool_manager.transition_status(pool.pool_id, PoolStatus.COMPLETED)
            if rider.route_coords:
                end_pt = rider.route_coords[-1]
                rider.lat = end_pt[0]
                rider.lon = end_pt[1]
            rider.state = RiderState.IDLE
            rider.pooled_order_ids = []
            rider.route_coords = []
            rider.segment_distances_m = []
            rider.segment_durations_s = []
            rider.segment_traffic_multipliers = []
            rider.current_segment_idx = 0
            rider.segment_progress = 0.0
            rider.speed_kmh = DEFAULT_BASE_SPEED_KMH
            rider.active_graph = None
            rider.graph_node_path = []
            rider.stop_schedule = []
            rider.next_stop_idx = 0
        return remaining_dt_s

    def _on_order_delivered(self, order: OrderRecord) -> None:
        if self.review_integrity is not None and order.review_token is None:
            order.review_token = self.review_integrity.issue_order_review_token(order.order_id)

        delivered_dt = order.delivered_dt or self.sim_clock
        actual_kpt = (
            max(0.0, (order.food_ready_dt - order.kot_trigger_dt).total_seconds() / 60.0)
            if order.food_ready_dt is not None
            else max(0.0, order.kpt_total_mins)
        )
        est_kpt = (
            order.prep_time_estimate.base_kpt_mins
            if order.prep_time_estimate is not None
            else max(0.0, order.kpt_total_mins - order.delay_minutes_applied)
        )
        actual_deliv = max(0.0, (delivered_dt - order.created_at).total_seconds() / 60.0)
        scheduled_on_time: Optional[bool] = (
            delivered_dt <= order.target_time if order.target_time is not None else None
        )
        pooling_delay = (
            max(0.0, actual_deliv - order.initial_live_eta_mins)
            if order.is_pooled and order.initial_live_eta_mins > 0.0
            else 0.0
        )
        order.pooling_delay_mins = round(pooling_delay, 2)

        self._pending_telemetry.append(
            OrderTelemetryRecord(
                order_id=order.order_id,
                restaurant_id=normalize_restaurant_slug(order.restaurant),
                restaurant_name=order.restaurant,
                food_item=order.food_item,
                estimated_kpt_mins=round(est_kpt, 2),
                actual_kpt_mins=round(actual_kpt, 2),
                kitchen_delay_mins=round(order.delay_minutes_applied, 2),
                estimated_delivery_mins=round(order.initial_live_eta_mins, 2),
                actual_delivery_mins=round(actual_deliv, 2),
                freshness_violated=order.freshness_violated,
                pooling_delay_mins=round(pooling_delay, 2),
                was_pooled=order.is_pooled,
                scheduled_on_time=scheduled_on_time,
                sim_hour_ist=delivered_dt.hour,
                completed_at=delivered_dt.isoformat(),
            )
        )
        self.timely_ordering.kitchen_capacity.mark_order_completed(
            order.restaurant, order.order_id, actual_kpt_mins=actual_kpt
        )
        self._pending_slot_releases.append(order.order_id)
        if order.schedule_plan is not None:
            completed_plan = order.schedule_plan.model_copy(
                update={
                    "schedule_status": "COMPLETED",
                    "predicted_delivery_time": delivered_dt.isoformat(),
                }
            )
            order.schedule_plan = completed_plan
            self.timely_ordering.plans[order.order_id] = completed_plan
            self._pending_schedule_upserts.append((completed_plan, "completed"))

    def get_order_review_token(self, order_id: str) -> Optional[str]:
        order = self.orders.get(order_id)
        if order is None or order.state != OrderState.DELIVERED:
            return None
        if order.review_token is None and self.review_integrity is not None:
            order.review_token = self.review_integrity.issue_order_review_token(order.order_id)
        return order.review_token

    async def update_order_live_pulse(
        self,
        restaurant_branch_id: str,
        food_item: str,
        live_pulse_score: Optional[float],
        review_tags: list[str],
    ) -> None:
        norm_dish = normalize_food_name(food_item)
        async with self.lock:
            for order in self.orders.values():
                if (
                    order.restaurant_branch_id == restaurant_branch_id
                    and normalize_food_name(order.food_item) == norm_dish
                ):
                    order.live_pulse_score = live_pulse_score
                    order.review_tags = list(review_tags)

    async def step(self, real_dt_seconds: float = 1.0) -> None:
        async with self.lock:
            sim_dt_seconds = real_dt_seconds * self.time_scale
            sim_dt_mins = sim_dt_seconds / 60.0
            self.sim_clock += timedelta(seconds=sim_dt_seconds)

            # 1. Release pre-scheduled orders whose KOT trigger time has arrived (single-fire priority queue)
            due_events = self.timely_ordering.kot_scheduler.pop_due_events(self.sim_clock)
            due_kot_ids: set[str] = set()
            for ev in due_events:
                order = self.orders.get(ev.order_id)
                if order is None:
                    continue
                if ev.event_type == "KOT_TRIGGER" and order.state == OrderState.SCHEDULED_HOLD:
                    due_kot_ids.add(order.order_id)
                elif ev.event_type == "RIDER_DISPATCH" and order.schedule_plan is not None:
                    updated_p = order.schedule_plan.model_copy(update={"rider_dispatched": True})
                    order.schedule_plan = updated_p
                    self.timely_ordering.plans[order.order_id] = updated_p

            # Compatibility check for any un-queued hold orders whose trigger passed
            for o in self.orders.values():
                if (
                    o.state == OrderState.SCHEDULED_HOLD
                    and self.sim_clock >= o.kot_trigger_dt
                    and o.order_id not in due_kot_ids
                ):
                    if self.timely_ordering.kot_scheduler.mark_kot_fired_manually(o.order_id):
                        due_kot_ids.add(o.order_id)

            for oid in sorted(due_kot_ids):
                order = self.orders[oid]
                order.state = OrderState.KOT_FIRED_PREPARING
                order.kot_fired = True
                self.timely_ordering.kitchen_capacity.mark_kot_fired(order.restaurant, order.order_id)
                await self._assign_or_pool_order(order)
                if order.schedule_plan is not None:
                    updated_plan = order.schedule_plan.model_copy(
                        update={
                            "kot_fired": True,
                            "schedule_status": "KOT_FIRED",
                            "assigned_rider_id": order.rider_id,
                        }
                    )
                    order.schedule_plan = updated_plan
                    self.timely_ordering.plans[order.order_id] = updated_plan
                    self._pending_schedule_upserts.append((updated_plan, "kot_fired"))
                    self._pending_kot_events.append(
                        (order.order_id, self.sim_clock.isoformat(), updated_plan.kitchen_slot_key)
                    )

            # 2. Advance KPT countdowns and freshness timers (freshness starts at food_ready_dt)
            for order in self.orders.values():
                if order.state in (
                    OrderState.SCHEDULED_HOLD,
                    OrderState.DELIVERED,
                    OrderState.CANCELLED,
                ):
                    continue
                if order.kpt_remaining_mins > 0.0:
                    order.kpt_remaining_mins = max(0.0, order.kpt_remaining_mins - sim_dt_mins)
                    if order.kpt_remaining_mins <= 0.0 and order.food_ready_dt is None:
                        order.food_ready_dt = self.sim_clock
                else:
                    if order.food_ready_dt is None:
                        order.food_ready_dt = self.sim_clock
                    # Freshness ticks from food-ready point (wait + delivery transit)
                    order.freshness_remaining_mins = max(
                        0.0, order.freshness_remaining_mins - sim_dt_mins
                    )
                    if order.freshness_remaining_mins <= 0.0:
                        order.freshness_violated = True

            # 3. Advance pickup approach & waiting riders
            for rider in self.riders.values():
                if rider.state == RiderState.IDLE or not rider.pooled_order_ids:
                    continue

                if rider.state in (
                    RiderState.EN_ROUTE_TO_PICKUP,
                    RiderState.RIDER_WAITING_AT_RESTAURANT,
                ):
                    if rider.pickup_approach_mins > 0.0:
                        rider.pickup_approach_mins = max(
                            0.0, rider.pickup_approach_mins - sim_dt_mins
                        )

                    if rider.pickup_approach_mins <= 0.0:
                        # Check current pickup stop(s) at current_segment_idx
                        pending_pickups = [
                            s
                            for s in rider.stop_schedule[rider.next_stop_idx :]
                            if s["action"] == "PICKUP"
                            and int(s["end_seg_idx"]) <= rider.current_segment_idx
                            and not s.get("completed")
                        ]
                        waiting_any = False
                        for stop in pending_pickups:
                            o = self.orders.get(stop["order_id"])
                            if o and o.kpt_remaining_mins > 0.0:
                                o.state = OrderState.RIDER_WAITING_AT_RESTAURANT
                                waiting_any = True

                        if waiting_any:
                            rider.state = RiderState.RIDER_WAITING_AT_RESTAURANT
                        else:
                            for stop in pending_pickups:
                                stop["completed"] = True
                                o = self.orders.get(stop["order_id"])
                                if o:
                                    o.picked_up = True
                                    o.picked_up_dt = self.sim_clock
                                    o.state = OrderState.OUT_FOR_DELIVERY
                            while (
                                rider.next_stop_idx < len(rider.stop_schedule)
                                and rider.stop_schedule[rider.next_stop_idx].get("completed")
                            ):
                                rider.next_stop_idx += 1
                            rider.state = RiderState.OUT_FOR_DELIVERY
                            pool = self.pool_manager.get_pool_for_rider(rider.rider_id)
                            if pool is not None:
                                self.pool_manager.transition_status(
                                    pool.pool_id, PoolStatus.IN_TRANSIT
                                )

            # 4. Advance OUT_FOR_DELIVERY riders along multi-stop segments
            for rider in self.riders.values():
                if rider.state != RiderState.OUT_FOR_DELIVERY or len(rider.route_coords) < 2:
                    continue

                remaining_dt_s = sim_dt_seconds
                num_segments = len(rider.route_coords) - 1

                # Do not advance past the next uncompleted stop boundary until processed
                while remaining_dt_s > 0.0 and rider.current_segment_idx < num_segments:
                    next_boundary = num_segments
                    if rider.next_stop_idx < len(rider.stop_schedule):
                        next_boundary = min(
                            num_segments,
                            int(rider.stop_schedule[rider.next_stop_idx]["end_seg_idx"]),
                        )

                    if rider.current_segment_idx >= next_boundary:
                        remaining_dt_s = self._complete_stop_and_check_idle(rider, remaining_dt_s)
                        if rider.state != RiderState.OUT_FOR_DELIVERY:
                            break
                        continue

                    idx = rider.current_segment_idx
                    base_dur_s = rider.segment_durations_s[idx]
                    traffic_mult = max(1.0, rider.segment_traffic_multipliers[idx])
                    effective_dur_s = base_dur_s * traffic_mult

                    if effective_dur_s <= 1e-6:
                        rider.current_segment_idx += 1
                        rider.segment_progress = 0.0
                        remaining_dt_s = self._complete_stop_and_check_idle(rider, remaining_dt_s)
                        if rider.state != RiderState.OUT_FOR_DELIVERY:
                            break
                        continue

                    rem_seg_s = effective_dur_s * (1.0 - rider.segment_progress)
                    if remaining_dt_s >= rem_seg_s:
                        remaining_dt_s -= rem_seg_s
                        rider.current_segment_idx += 1
                        rider.segment_progress = 0.0
                        remaining_dt_s = self._complete_stop_and_check_idle(rider, remaining_dt_s)
                        if rider.state != RiderState.OUT_FOR_DELIVERY:
                            break
                    else:
                        rider.segment_progress += remaining_dt_s / effective_dur_s
                        remaining_dt_s = 0.0

                if rider.state == RiderState.OUT_FOR_DELIVERY:
                    if rider.current_segment_idx >= num_segments:
                        self._complete_stop_and_check_idle(rider, remaining_dt_s)
                    else:
                        idx = rider.current_segment_idx
                        p1, p2 = rider.route_coords[idx], rider.route_coords[idx + 1]
                        prog = rider.segment_progress
                        rider.lat = p1[0] + (p2[0] - p1[0]) * prog
                        rider.lon = p1[1] + (p2[1] - p1[1]) * prog
                        rider.bearing = compute_bearing(p1[0], p1[1], p2[0], p2[1])

                        seg_dur_s = rider.segment_durations_s[idx] * max(
                            1.0, rider.segment_traffic_multipliers[idx]
                        )
                        seg_km = rider.segment_distances_m[idx] / 1000.0
                        if seg_dur_s > 1e-6:
                            rider.speed_kmh = round(seg_km / (seg_dur_s / 3600.0), 2)

            self._update_active_algorithm()
            self._refresh_all_metrics()
            pending_telemetry = list(self._pending_telemetry)
            self._pending_telemetry.clear()

        if self.review_repository is not None and pending_telemetry:
            for telemetry in pending_telemetry:
                try:
                    await self.review_repository.record_order_telemetry(telemetry)
                except Exception:
                    pass

        await self._flush_schedule_persistence()

    def _attempt_traffic_reroute(
        self,
        rider: RiderRecord,
        congested_segment_idx: Optional[int] = None,
        road_blocked: bool = False,
        force_bypass_cooldown: bool = True,
    ) -> bool:
        graph = rider.active_graph
        node_path = rider.graph_node_path
        if (
            graph is None
            or not graph.street_rerouting_supported
            or len(node_path) != len(rider.route_coords)
        ):
            return False

        if congested_segment_idx is not None and congested_segment_idx < len(node_path) - 1:
            u = node_path[congested_segment_idx]
            v = node_path[congested_segment_idx + 1]
            try:
                if road_blocked:
                    graph.block_edge(u, v)
                else:
                    graph.update_edge_weight(
                        u,
                        v,
                        traffic_multiplier=rider.segment_traffic_multipliers[congested_segment_idx],
                    )
            except KeyError:
                return False

        now_ts = self.sim_clock.timestamp()
        completed_stops = sum(1 for s in rider.stop_schedule if s.get("completed"))
        decision, n_coords, n_dists, n_durs, n_mults, n_nodes, exec_algo = (
            self.rerouting_engine.evaluate_and_reroute(
                rider_id=rider.rider_id,
                rider_state=rider.state,
                route_version=rider.route_version,
                route_coords=rider.route_coords,
                seg_distances_m=rider.segment_distances_m,
                seg_durations_s=rider.segment_durations_s,
                seg_multipliers=rider.segment_traffic_multipliers,
                current_seg_idx=rider.current_segment_idx,
                graph=graph,
                node_path=node_path,
                active_zone_orders=self._active_order_count(),
                now_ts=now_ts,
                road_blocked=(road_blocked or force_bypass_cooldown),
                preserved_completed_stops=completed_stops,
            )
        )
        if not decision.rerouted:
            return False

        rider.route_coords = n_coords
        rider.segment_distances_m = n_dists
        rider.segment_durations_s = n_durs
        rider.segment_traffic_multipliers = n_mults
        rider.graph_node_path = n_nodes
        rider.executed_algorithm = exec_algo
        rider.route_version = decision.new_route_version

        new_end_seg = len(rider.route_coords) - 1
        for stop in rider.stop_schedule:
            if stop["action"] == "DROP" and not stop.get("completed"):
                stop["end_seg_idx"] = new_end_seg

        for oid in rider.pooled_order_ids:
            if oid in self.orders:
                self.orders[oid].route_coords = [list(pt) for pt in rider.route_coords]
                self.orders[oid].segment_distances_m = list(rider.segment_distances_m)
                self.orders[oid].segment_durations_s = list(rider.segment_durations_s)
                self.orders[oid].executed_algorithm = exec_algo

        return True

    async def inject_traffic_jam(
        self,
        rider_id: str,
        route_version: int,
        segment_index: int,
        traffic_multiplier: float,
    ) -> dict[str, Any]:
        async with self.lock:
            rider = self.riders.get(rider_id)
            if rider is None:
                raise NotFoundError(f"Unknown rider_id: {rider_id}")

            if rider.state == RiderState.IDLE or not rider.route_coords:
                raise ConflictError(
                    f"Rider {rider_id} is IDLE and has no active route for traffic injection"
                )

            if rider.route_version != route_version:
                raise ConflictError(
                    f"Stale route_version {route_version} for rider {rider_id} "
                    f"(current is {rider.route_version})"
                )

            if segment_index < 0 or segment_index >= len(rider.segment_traffic_multipliers):
                raise ValidationDomainError(
                    f"segment_index {segment_index} out of bounds for rider {rider_id} "
                    f"(valid range: 0..{len(rider.segment_traffic_multipliers) - 1})"
                )

            rider.segment_traffic_multipliers[segment_index] = float(traffic_multiplier)
            if self.environment_manager is not None:
                self.environment_manager.record_manual_override(
                    rider_id, rider.route_version, segment_index, float(traffic_multiplier)
                )
            rerouted = self._attempt_traffic_reroute(
                rider, segment_index, force_bypass_cooldown=True
            )

            # For multi-order pools with multiple drops, re-evaluate remaining drop ordering if needed
            if (
                not rerouted
                and len(rider.pooled_order_ids) > 1
                and any(not s.get("completed") for s in rider.stop_schedule[rider.next_stop_idx :])
            ):
                undelivered = [
                    self.orders[oid]
                    for oid in rider.pooled_order_ids
                    if oid in self.orders and self.orders[oid].state != OrderState.DELIVERED
                ]
                specs = [self._order_to_stop_spec(o) for o in undelivered]
                reopt = await self.route_optimizer.optimize(
                    orders=specs,
                    rider_start_coords=[rider.lat, rider.lon],
                    rider_start_time=self.sim_clock,
                    rider_capacity=rider.carrying_capacity,
                    active_zone_orders=self._active_order_count(),
                    traffic_factor=max(1.0, traffic_multiplier),
                    reconstruct_geometry=False,
                )
                if not reopt.feasible:
                    for o in undelivered:
                        if o.picked_up:
                            o.freshness_violated = True

            self._refresh_all_metrics()
            rescheduled_plans = await self.timely_ordering.recalculate_on_traffic(
                self.sim_clock, traffic_factor=traffic_multiplier
            )
            for updated_plan in rescheduled_plans:
                o = self.orders.get(updated_plan.order_id)
                if o is not None and o.state == OrderState.SCHEDULED_HOLD:
                    o.kot_trigger_dt = datetime.fromisoformat(updated_plan.kot_trigger_time)
                    o.schedule_plan = updated_plan
                    self._pending_schedule_upserts.append((updated_plan, "traffic_recalculation"))

            violated_ids = [
                oid
                for oid in rider.pooled_order_ids
                if oid in self.orders
                and (
                    self.orders[oid].live_eta_mins > self.orders[oid].freshness_remaining_mins + 1e-6
                    or self.orders[oid].freshness_violated
                )
            ]
            violation_note = (
                f"; freshness_warning_orders={violated_ids}" if violated_ids else ""
            )
            suffix = (
                f"rerouted via {rider.executed_algorithm} (route_version {rider.route_version})"
                if rerouted
                else f"no alternative path available, retained route_version {rider.route_version}"
            )
            response = {
                "success": True,
                "message": (
                    f"Applied {traffic_multiplier}x traffic multiplier to "
                    f"{rider_id} segment {segment_index}; {suffix}{violation_note}"
                ),
            }
        await self._flush_schedule_persistence()
        return response

    async def inject_kitchen_delay(
        self,
        order_id: str,
        delay_minutes: float,
    ) -> dict[str, Any]:
        async with self.lock:
            order = self.orders.get(order_id)
            if order is None:
                raise NotFoundError(f"Unknown order_id: {order_id}")

            if order.state not in (
                OrderState.KOT_FIRED_PREPARING,
                OrderState.RIDER_WAITING_AT_RESTAURANT,
            ):
                raise ConflictError(
                    f"Order {order_id} is in state {order.state.value}; "
                    f"kitchen delays only apply to KOT_FIRED_PREPARING or RIDER_WAITING_AT_RESTAURANT"
                )

            order.delay_minutes_applied += delay_minutes
            order.kpt_total_mins += delay_minutes
            order.kpt_remaining_mins = self.prep_time_estimator.recalculate_after_delay(
                order.kpt_remaining_mins, delay_minutes
            )
            order.food_ready_dt = None
            self.timely_ordering.kitchen_capacity.record_kitchen_delay(
                order.restaurant, delay_minutes
            )

            reassigned_note = ""
            if order.rider_id and order.rider_id in self.riders:
                rider = self.riders[order.rider_id]
                if rider.pickup_approach_mins <= 0.0:
                    order.state = OrderState.RIDER_WAITING_AT_RESTAURANT
                    rider.state = RiderState.RIDER_WAITING_AT_RESTAURANT

                # Check if delay compromises other orders in the same pool
                if len(rider.pooled_order_ids) > 1:
                    batch_orders = [
                        self.orders[oid]
                        for oid in rider.pooled_order_ids
                        if oid in self.orders and self.orders[oid].state != OrderState.DELIVERED
                    ]
                    transit_mins = sum(
                        rider.segment_durations_s[i] * max(1.0, rider.segment_traffic_multipliers[i])
                        for i in range(len(rider.segment_durations_s))
                    ) / 60.0
                    max_ready = max(
                        self.sim_clock + timedelta(minutes=o.kpt_remaining_mins)
                        for o in batch_orders
                    )
                    compromised = any(
                        not evaluate_order_freshness(
                            food_ready_time=(
                                o.food_ready_dt
                                or self.sim_clock + timedelta(minutes=o.kpt_remaining_mins)
                            ),
                            predicted_pickup_time=max_ready,
                            transit_duration_mins=transit_mins,
                            freshness_limit_mins=o.freshness_limit_mins,
                        ).is_feasible
                        for o in batch_orders
                    )
                    if compromised and not order.picked_up:
                        # Split delayed un-picked-up order onto its own rider so existing orders aren't spoiled
                        rider.pooled_order_ids = [
                            oid for oid in rider.pooled_order_ids if oid != order.order_id
                        ]
                        rider.stop_schedule = [
                            s for s in rider.stop_schedule if s["order_id"] != order.order_id
                        ]
                        rider.next_stop_idx = min(rider.next_stop_idx, len(rider.stop_schedule))
                        for oid in rider.pooled_order_ids:
                            self.orders[oid].is_pooled = len(rider.pooled_order_ids) > 1
                        order.rider_id = None
                        order.is_pooled = False
                        order.state = OrderState.KOT_FIRED_PREPARING

                        new_rider = self._create_rider(
                            order.route_coords[0][0], order.route_coords[0][1]
                        )
                        new_rider.pooled_order_ids = [order.order_id]
                        new_rider.route_coords = [list(pt) for pt in order.route_coords]
                        new_rider.segment_distances_m = list(order.segment_distances_m)
                        new_rider.segment_durations_s = list(order.segment_durations_s)
                        new_rider.segment_traffic_multipliers = [1.0] * len(order.segment_durations_s)
                        new_rider.route_version = 1
                        new_rider.state = RiderState.EN_ROUTE_TO_PICKUP
                        new_rider.pickup_approach_mins = DEFAULT_APPROACH_MINS
                        new_rider.stop_schedule = [
                            {
                                "order_id": order.order_id,
                                "action": "PICKUP",
                                "coords": list(order.route_coords[0]),
                                "label": order.restaurant,
                                "end_seg_idx": 0,
                                "completed": False,
                            },
                            {
                                "order_id": order.order_id,
                                "action": "DROP",
                                "coords": list(order.route_coords[-1]),
                                "label": order.location,
                                "end_seg_idx": len(order.route_coords) - 1,
                                "completed": False,
                            },
                        ]
                        order.rider_id = new_rider.rider_id
                        reassigned_note = f"; split delayed order to {new_rider.rider_id}"

            self._refresh_all_metrics()
            if order.schedule_plan is not None and order.delivery_prediction is not None:
                updated_p = order.schedule_plan.model_copy(
                    update={
                        "estimated_kpt_mins": round(order.kpt_total_mins, 2),
                        "predicted_delivery_time": order.delivery_prediction.predicted_arrival,
                        "revision": order.schedule_plan.revision + 1,
                    }
                )
                order.schedule_plan = updated_p
                self.timely_ordering.plans[order.order_id] = updated_p
                self._pending_schedule_upserts.append((updated_p, f"kitchen_delay_{delay_minutes}m"))

            response = {
                "success": True,
                "message": (
                    f"Added {delay_minutes}m kitchen delay to {order_id} "
                    f"(kpt_remaining={round(order.kpt_remaining_mins, 2)}m){reassigned_note}"
                ),
            }
        await self._flush_schedule_persistence()
        return response

    async def start(self) -> dict[str, Any]:
        async with self.lock:
            self.running = True
            return {
                "success": True,
                "running": self.running,
                "sim_time": self.sim_clock.isoformat(),
            }

    async def pause(self) -> dict[str, Any]:
        async with self.lock:
            self.running = False
            return {
                "success": True,
                "running": self.running,
                "sim_time": self.sim_clock.isoformat(),
            }

    async def reschedule_scheduled_order(
        self, order_id: str, new_target_time: datetime
    ) -> ScheduledOrderPlan:
        async with self.lock:
            order = self.orders.get(order_id)
            if order is None:
                raise NotFoundError(f"Unknown order_id: {order_id}")
            if order.state != OrderState.SCHEDULED_HOLD:
                raise ConflictError(
                    f"Order {order_id} is in state {order.state.value}; cannot reschedule after KOT firing"
                )
            new_target_dt = new_target_time.astimezone(self.timezone)
            try:
                updated_plan = await self.timely_ordering.reschedule_order(
                    order_id=order_id,
                    new_target_dt=new_target_dt,
                    sim_now=self.sim_clock,
                )
            except ImpossibleScheduleError as exc:
                raise ValidationDomainError(
                    str(exc), alternative_slots=exc.alternative_slots
                ) from exc
            except (SchedulingConflictError, DeliverySlotConflictError, KitchenCapacityError) as exc:
                raise CapacityConflictError(
                    str(exc), alternative_slots=getattr(exc, "alternative_slots", [])
                ) from exc

            order.target_time = new_target_dt
            order.kot_trigger_dt = datetime.fromisoformat(updated_plan.kot_trigger_time)
            order.schedule_plan = updated_plan
            self._pending_schedule_upserts.append((updated_plan, "rescheduled"))
            self._refresh_all_metrics()
        await self._flush_schedule_persistence()
        return updated_plan

    async def cancel_order(self, order_id: str) -> tuple[OrderRecord, Optional[ScheduledOrderPlan]]:
        async with self.lock:
            order = self.orders.get(order_id)
            if order is None:
                raise NotFoundError(f"Unknown order_id: {order_id}")
            if order.state == OrderState.CANCELLED:
                return order, order.schedule_plan
            if order.target_time is None:
                raise ConflictError(f"Immediate order {order_id} cannot be cancelled")
            if (
                order.state != OrderState.SCHEDULED_HOLD
                or order.kot_fired
                or self.sim_clock >= order.kot_trigger_dt
            ):
                raise ConflictError(
                    f"Order {order_id} can no longer be cancelled because kitchen preparation or KOT deadline has passed"
                )
            if order.rider_id and order.rider_id in self.riders:
                order.rider_id = None
            try:
                cancelled_plan = await self.timely_ordering.cancel_order(order_id)
            except SchedulingConflictError as exc:
                raise ConflictError(str(exc)) from exc
            order.state = OrderState.CANCELLED
            order.cancelled_dt = self.sim_clock
            order.kpt_remaining_mins = 0.0
            order.live_eta_mins = 0.0
            order.rider_id = None
            order.is_pooled = False
            order.schedule_plan = cancelled_plan
            self._pending_schedule_upserts.append((cancelled_plan, "cancelled"))
            self._update_active_algorithm()
            self._refresh_all_metrics()
        await self._flush_schedule_persistence()
        return order, cancelled_plan

    async def cancel_scheduled_order(self, order_id: str) -> ScheduledOrderPlan:
        _, cancelled_plan = await self.cancel_order(order_id)
        if cancelled_plan is None:
            raise NotFoundError(f"No schedule plan recorded for {order_id}")
        return cancelled_plan

    def get_scheduled_order_detail(self, order_id: str) -> tuple[ScheduledOrderPlan, dict[str, Any]]:
        order = self.orders.get(order_id)
        if order is None:
            raise NotFoundError(f"Unknown order_id: {order_id}")
        plan = order.schedule_plan or self.timely_ordering.plans.get(order_id)
        if plan is None:
            raise NotFoundError(f"No schedule plan recorded for {order_id}")
        rider = self.riders.get(order.rider_id) if order.rider_id else None
        eta = self.timely_ordering.eta_engine.compute_order_eta(
            order_id=order.order_id,
            order_state=order.state,
            order_route_coords=order.route_coords,
            order_seg_durations_s=order.segment_durations_s,
            kpt_remaining_mins=order.kpt_remaining_mins,
            kot_trigger_dt=order.kot_trigger_dt,
            sim_clock=self.sim_clock,
            rider_state=rider.state if rider is not None else None,
            rider_lat=rider.lat if rider is not None else None,
            rider_lon=rider.lon if rider is not None else None,
            rider_seg_durations_s=rider.segment_durations_s if rider is not None else None,
            rider_seg_multipliers=rider.segment_traffic_multipliers if rider is not None else None,
            rider_current_seg_idx=rider.current_segment_idx if rider is not None else 0,
            rider_segment_progress=rider.segment_progress if rider is not None else 0.0,
            rider_stop_schedule=rider.stop_schedule if rider is not None else None,
            rider_next_stop_idx=rider.next_stop_idx if rider is not None else 0,
        )
        pred = order.delivery_prediction or self.timely_ordering.predictor.predict(
            order_id=order.order_id,
            state=order.state,
            sim_clock=self.sim_clock,
            live_eta_mins=eta.live_eta_mins,
            target_time=order.target_time,
            min_kpt_mins=plan.min_kpt_mins,
            max_kpt_mins=plan.max_kpt_mins,
            transit_mins=sum(order.segment_durations_s) / 60.0,
            delivered_dt=order.delivered_dt,
        )
        return plan, {"eta": eta, "prediction": pred}

    async def apply_environmental_refresh(
        self,
        rider_id: str,
        expected_route_version: int,
        segment_multipliers: list[float],
        closed_indices: list[int],
        weather_uncertainty_factor: float = 0.0,
    ) -> bool:
        """
        Apply background-computed traffic & weather multipliers under lock ONLY if
        route_version matches and NEVER overriding manual /chaos/traffic jams.
        """
        async with self.lock:
            rider = self.riders.get(rider_id)
            if rider is None or rider.state == RiderState.IDLE:
                return False
            if rider.route_version != expected_route_version:
                return False
            if len(segment_multipliers) != len(rider.segment_traffic_multipliers):
                return False

            manual_overrides = (
                self.environment_manager.get_manual_overrides(rider_id, rider.route_version)
                if self.environment_manager is not None
                else {}
            )
            for idx, val in enumerate(segment_multipliers):
                if idx in manual_overrides:
                    rider.segment_traffic_multipliers[idx] = manual_overrides[idx]
                else:
                    rider.segment_traffic_multipliers[idx] = max(1.0, float(val))

            for oid in rider.pooled_order_ids:
                if oid in self.orders:
                    self.orders[oid].weather_uncertainty_factor = max(
                        0.0, float(weather_uncertainty_factor)
                    )

            if rider.active_graph is not None and rider.graph_node_path:
                EnvironmentManager.apply_to_graph(
                    rider.active_graph,
                    rider.graph_node_path,
                    rider.segment_traffic_multipliers,
                    closed_indices=closed_indices,
                )
                if closed_indices or any(m >= 1.5 for m in rider.segment_traffic_multipliers):
                    self._attempt_traffic_reroute(
                        rider,
                        congested_segment_idx=(closed_indices[0] if closed_indices else None),
                        road_blocked=bool(closed_indices),
                        force_bypass_cooldown=False,
                    )

            self._refresh_all_metrics()
            return True

    async def reset(self) -> dict[str, Any]:
        async with self.lock:
            self.sim_clock = datetime.now(self.timezone)
            self.active_algorithm = AlgorithmMode.A_STAR
            self.orders.clear()
            self.riders.clear()
            self._pending_telemetry.clear()
            self._pending_schedule_upserts.clear()
            self._pending_kot_events.clear()
            self._pending_slot_releases.clear()
            self.pool_manager.reset()
            self.timely_ordering.reset()
            self.rerouting_engine.reset()
            if self.environment_manager is not None:
                self.environment_manager.clear_manual_overrides()
            self._order_seq = 100
            self._rider_seq = 0
            self._seed_initial_riders()
            res = {
                "success": True,
                "running": self.running,
                "sim_time": self.sim_clock.isoformat(),
            }
        if self.schedule_repository is not None and self.timely_ordering.config.persistence_enabled:
            try:
                await self.schedule_repository.clear_session()
            except Exception:
                pass
        return res

    def get_snapshot(self) -> dict[str, Any]:
        return {
            "sim_time": self.sim_clock.isoformat(),
            "active_algorithm": self.active_algorithm.value,
            "riders": [rider.to_dict() for rider in self.riders.values()],
            "orders": [order.to_dict(self.sim_clock) for order in self.orders.values()],
        }
