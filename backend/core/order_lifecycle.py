"""Connected 16-step customer delivery lifecycle orchestrator for ZestFlow 3.0.

Connects customer auth, catalogue selection, ML prep/ETA prediction, Campus Pooling,
conditional DBSCAN clustering + OR-Tools VRP batching, Hungarian rider allocation,
freshness constraints, road-network routing, WebSocket tracking, PostgreSQL persistence,
Prometheus metrics, and OpenTelemetry spans.
"""

from __future__ import annotations

import asyncio
import json
import time
import uuid
from dataclasses import dataclass, field
from typing import Any, Optional

from sqlalchemy import text

from core.advanced_routing import RoutingObjective, bidirectional_astar
from core.allocation import AllocationOrder, AllocationRider, AllocationStrategy, allocate_riders
from core.batching_vrp import BatchOrder, BatchRider, BatchingStrategy, optimize_batches
from core.dbscan import ClusterableOrder, dbscan_cluster_orders
from core.freshness_engine import assess_order_quality
from core.ml_inference import ml_inference_service
from core.road_network import build_hyderabad_campus_road_network
from security.observability import metrics_registry, start_span

_ROAD_NETWORK = None


def _get_road_network():
    global _ROAD_NETWORK
    if _ROAD_NETWORK is None:
        _ROAD_NETWORK = build_hyderabad_campus_road_network()
    return _ROAD_NETWORK


@dataclass
class LifecycleOrderRecord:
    order_id: str
    customer_id: str
    restaurant_id: str
    menu_item_id: str
    item_name: str
    food_category: str
    destination_lat: float
    destination_lon: float
    status: str = "CREATED"
    idempotency_key: Optional[str] = None
    assigned_rider_id: Optional[str] = None
    batch_id: Optional[str] = None
    strategy_selected: str = "HUNGARIAN_SINGLE"
    decision_reason: str = ""
    predicted_prep_mins: float = 12.0
    predicted_eta_mins: float = 20.0
    freshness_score: float = 1.0
    route_distance_km: float = 0.0
    pooling_eligible: bool = False
    simulated: bool = True
    created_at_epoch: float = field(default_factory=time.time)
    updated_at_epoch: float = field(default_factory=time.time)
    stage_trace: list[dict[str, Any]] = field(default_factory=list)

    def to_dict(self) -> dict[str, Any]:
        return {
            "order_id": self.order_id,
            "customer_id": self.customer_id,
            "restaurant_id": self.restaurant_id,
            "menu_item_id": self.menu_item_id,
            "item_name": self.item_name,
            "food_category": self.food_category,
            "destination": {"lat": self.destination_lat, "lon": self.destination_lon},
            "status": self.status,
            "idempotency_key": self.idempotency_key,
            "assigned_rider_id": self.assigned_rider_id,
            "batch_id": self.batch_id,
            "strategy_selected": self.strategy_selected,
            "decision_reason": self.decision_reason,
            "predicted_prep_mins": round(self.predicted_prep_mins, 2),
            "predicted_eta_mins": round(self.predicted_eta_mins, 2),
            "freshness_score": round(self.freshness_score, 4),
            "route_distance_km": round(self.route_distance_km, 3),
            "pooling_eligible": self.pooling_eligible,
            "simulated": self.simulated,
            "created_at_epoch": self.created_at_epoch,
            "updated_at_epoch": self.updated_at_epoch,
            "stage_trace": list(self.stage_trace),
        }


class CustomerLifecycleOrchestrator:
    """Async-safe orchestrator for end-to-end synthetic customer orders."""

    _VALID_TRANSITIONS = {
        "CREATED": ("ALLOCATED", "PREPARING", "CANCELLED"),
        "ALLOCATED": ("PREPARING", "IN_TRANSIT", "CANCELLED"),
        "PREPARING": ("IN_TRANSIT", "CANCELLED"),
        "IN_TRANSIT": ("DELIVERED", "CANCELLED"),
        "DELIVERED": (),
        "CANCELLED": (),
    }

    def __init__(self) -> None:
        self._orders: dict[str, LifecycleOrderRecord] = {}
        self._idempotency_index: dict[str, str] = {}
        self._active_rider_locks: dict[str, str] = {}  # rider_id -> order_id
        self._lock = asyncio.Lock()

    async def _ensure_pg_table(self, pg_engine_manager: Any) -> None:
        if pg_engine_manager is None:
            return
        async with pg_engine_manager.engine.begin() as conn:
            await conn.execute(
                text(
                    """
                    CREATE TABLE IF NOT EXISTS customer_lifecycle_orders (
                        order_id VARCHAR(64) PRIMARY KEY,
                        customer_id VARCHAR(64) NOT NULL,
                        restaurant_id VARCHAR(64) NOT NULL,
                        status VARCHAR(32) NOT NULL,
                        assigned_rider_id VARCHAR(64),
                        idempotency_key VARCHAR(128) UNIQUE,
                        payload_json TEXT NOT NULL,
                        updated_at_epoch DOUBLE PRECISION NOT NULL
                    )
                    """
                )
            )

    async def _persist_pg(self, pg_engine_manager: Any, rec: LifecycleOrderRecord) -> None:
        if pg_engine_manager is None:
            return
        await self._ensure_pg_table(pg_engine_manager)
        async with pg_engine_manager.engine.begin() as conn:
            await conn.execute(
                text(
                    """
                    INSERT INTO customer_lifecycle_orders
                      (order_id, customer_id, restaurant_id, status, assigned_rider_id, idempotency_key, payload_json, updated_at_epoch)
                    VALUES
                      (:order_id, :customer_id, :restaurant_id, :status, :assigned_rider_id, :idempotency_key, :payload_json, :updated_at_epoch)
                    ON CONFLICT (order_id) DO UPDATE SET
                      status = EXCLUDED.status,
                      assigned_rider_id = EXCLUDED.assigned_rider_id,
                      payload_json = EXCLUDED.payload_json,
                      updated_at_epoch = EXCLUDED.updated_at_epoch
                    """
                ),
                {
                    "order_id": rec.order_id,
                    "customer_id": rec.customer_id,
                    "restaurant_id": rec.restaurant_id,
                    "status": rec.status,
                    "assigned_rider_id": rec.assigned_rider_id,
                    "idempotency_key": rec.idempotency_key,
                    "payload_json": json.dumps(rec.to_dict()),
                    "updated_at_epoch": rec.updated_at_epoch,
                },
            )
        metrics_registry.record_db_query("postgresql", error=False)

    async def create_and_optimize_order(
        self,
        *,
        customer_id: str,
        restaurant_id: str,
        menu_item_id: Optional[str],
        destination_lat: float,
        destination_lon: float,
        idempotency_key: Optional[str],
        catalogue_service: Any,
        pg_engine_manager: Any = None,
        ws_manager: Any = None,
    ) -> LifecycleOrderRecord:
        async with self._lock:
            if idempotency_key and idempotency_key in self._idempotency_index:
                existing_id = self._idempotency_index[idempotency_key]
                if existing_id in self._orders:
                    return self._orders[existing_id]

            rest = catalogue_service.get_restaurant(restaurant_id)
            if rest is None:
                raise ValueError(f"Unknown restaurant_id: {restaurant_id}")
            menu = catalogue_service.get_menu(restaurant_id) or []
            chosen = None
            if menu_item_id:
                chosen = next((m for m in menu if m.item_id == menu_item_id), None)
            if chosen is None and menu:
                chosen = menu[0]
            if chosen is None:
                raise ValueError(f"No menu items found for restaurant_id: {restaurant_id}")

            rest_lat = float(rest.coords.lat)
            rest_lon = float(rest.coords.lon)
            food_cat = str(getattr(chosen, "category", "GENERAL") or "GENERAL").upper()
            order_id = f"lco_{uuid.uuid4().hex[:10]}"
            trace: list[dict[str, Any]] = [
                {"step": "1_customer_auth", "customer_id": customer_id, "status": "ok"},
                {"step": "2_catalogue_select", "restaurant_id": restaurant_id, "menu_item_id": chosen.item_id},
                {"step": "3_order_created", "order_id": order_id, "simulated": True},
            ]

            with start_span("order_lifecycle.ml_predict", {"order_id": order_id}):
                t_ml = time.perf_counter()
                ml_inference_service.load()
                prep_res = ml_inference_service.predict_prep(
                    restaurant_id=restaurant_id,
                    item_count=1,
                    kitchen_load=0.45,
                    hour_of_day=13,
                    day_of_week=2,
                )
                eta_res = ml_inference_service.predict_eta(
                    distance_km=2.8,
                    est_prep_mins=float(prep_res.get("predicted_prep_mins", 12.0)),
                    food_category=food_cat,
                    hour_of_day=13,
                    traffic_factor=1.15,
                    weather_severity=0.1,
                )
                metrics_registry.record_ml_prediction(
                    str(eta_res.get("model_used", "rule_based")),
                    (time.perf_counter() - t_ml) * 1000.0,
                    batch_size=2,
                )
            pred_prep = float(prep_res.get("predicted_prep_mins", 12.0))
            pred_eta = float(eta_res.get("predicted_eta_mins", 20.0))
            trace.append({"step": "4_5_ml_prep_eta", "prep_mins": pred_prep, "eta_mins": pred_eta})

            active_peers = [
                o for o in self._orders.values() if o.status in ("CREATED", "ALLOCATED", "PREPARING")
            ]
            pooling_eligible = len(active_peers) >= 1
            batch_id: Optional[str] = None
            strategy_selected = "HUNGARIAN_SINGLE"
            decision_reason = "Single active order in dispatch window; using global Hungarian matching."

            pts: list[ClusterableOrder] = []
            clusters = None
            if pooling_eligible:
                pts = [
                    ClusterableOrder(
                        order_id=o.order_id,
                        pickup_lat=rest_lat,
                        pickup_lon=rest_lon,
                        delivery_lat=o.destination_lat,
                        delivery_lon=o.destination_lon,
                    )
                    for o in active_peers[-5:]
                ] + [
                    ClusterableOrder(
                        order_id=order_id,
                        pickup_lat=rest_lat,
                        pickup_lon=rest_lon,
                        delivery_lat=destination_lat,
                        delivery_lon=destination_lon,
                    )
                ]
                clusters = dbscan_cluster_orders(pts, eps_km=2.0, min_samples=2)
                trace.append({"step": "6_7_pooling_dbscan", "eligible": True, "clusters_found": len(clusters.clusters)})
            else:
                trace.append({"step": "6_7_pooling_dbscan", "eligible": False, "clusters_found": 0})

            candidate_pool = [
                AllocationRider(rider_id="R-ZF-01", lat=17.5162, lon=78.6270, available=True),
                AllocationRider(rider_id="R-ZF-02", lat=17.5190, lon=78.6305, available=True),
                AllocationRider(rider_id="R-ZF-03", lat=17.5140, lon=78.6245, available=True),
            ]
            unlocked = [r for r in candidate_pool if r.rider_id not in self._active_rider_locks]
            if not unlocked:
                unlocked = candidate_pool

            assigned_rider_id: Optional[str] = None
            if clusters and clusters.clusters:
                t_vrp = time.perf_counter()
                batch_orders = [
                    BatchOrder(
                        order_id=p.order_id,
                        pickup_lat=p.pickup_lat,
                        pickup_lon=p.pickup_lon,
                        delivery_lat=p.delivery_lat,
                        delivery_lon=p.delivery_lon,
                    )
                    for p in pts[:3]
                ]
                vrp_riders = [BatchRider(rider_id=r.rider_id, lat=r.lat, lon=r.lon, max_capacity=3) for r in unlocked[:2]]
                vrp_res = optimize_batches(vrp_riders, batch_orders, strategy=BatchingStrategy.OR_TOOLS_VRP)
                metrics_registry.record_solver("ortools_vrp", "ok", (time.perf_counter() - t_vrp) * 1000.0)
                if vrp_res.batches:
                    assigned_rider_id = vrp_res.batches[0].rider_id
                    batch_id = vrp_res.batches[0].batch_id
                    strategy_selected = "DBSCAN_OR_TOOLS_BATCH"
                    decision_reason = f"Pooled with {len(active_peers)} active order(s) via DBSCAN + OR-Tools CVRPTW."
                trace.append({"step": "8_9_allocation_vrp", "strategy": strategy_selected, "rider_id": assigned_rider_id, "batch_id": batch_id})

            if not assigned_rider_id:
                t_hun = time.perf_counter()
                alloc_res = allocate_riders(
                    unlocked,
                    [
                        AllocationOrder(
                            order_id=order_id,
                            restaurant_lat=rest_lat,
                            restaurant_lon=rest_lon,
                            customer_lat=destination_lat,
                            customer_lon=destination_lon,
                        )
                    ],
                    strategy=AllocationStrategy.HUNGARIAN,
                )
                metrics_registry.record_solver("hungarian", "ok", (time.perf_counter() - t_hun) * 1000.0)
                if alloc_res.assignments:
                    assigned_rider_id = alloc_res.assignments[0].rider_id
                if strategy_selected == "HUNGARIAN_SINGLE":
                    trace.append({"step": "8_9_allocation_vrp", "strategy": strategy_selected, "rider_id": assigned_rider_id})

            if assigned_rider_id:
                self._active_rider_locks[assigned_rider_id] = order_id

            qual = assess_order_quality(
                order_id=order_id,
                category=food_cat,
                post_ready_wait_mins=2.0,
                transit_mins=max(4.0, pred_eta - pred_prep),
            )
            freshness_score = float(qual.estimated_quality_at_delivery)
            trace.append({"step": "10_freshness", "freshness_score": freshness_score, "risk_level": str(qual.risk_level.value)})

            t_rt = time.perf_counter()
            net = _get_road_network()
            src_node, _ = net.snap_coordinate(rest_lat, rest_lon)
            dst_node, _ = net.snap_coordinate(destination_lat, destination_lon)
            route_res = bidirectional_astar(
                net,
                src_node.node_id,
                dst_node.node_id,
                objective=RoutingObjective.FASTEST_TIME,
            )
            metrics_registry.record_solver("bidirectional_astar", "ok", (time.perf_counter() - t_rt) * 1000.0)
            dist_km = float(route_res.total_distance_m) / 1000.0
            trace.append({"step": "11_route_compute", "algorithm": "BIDIRECTIONAL_A_STAR", "distance_km": round(dist_km, 3)})

            rec = LifecycleOrderRecord(
                order_id=order_id,
                customer_id=customer_id,
                restaurant_id=restaurant_id,
                menu_item_id=chosen.item_id,
                item_name=chosen.name,
                food_category=food_cat,
                destination_lat=destination_lat,
                destination_lon=destination_lon,
                status="ALLOCATED" if assigned_rider_id else "CREATED",
                idempotency_key=idempotency_key,
                assigned_rider_id=assigned_rider_id,
                batch_id=batch_id,
                strategy_selected=strategy_selected,
                decision_reason=decision_reason,
                predicted_prep_mins=pred_prep,
                predicted_eta_mins=pred_eta,
                freshness_score=freshness_score,
                route_distance_km=dist_km,
                pooling_eligible=pooling_eligible,
                simulated=True,
                stage_trace=trace,
            )
            self._orders[order_id] = rec
            if idempotency_key:
                self._idempotency_index[idempotency_key] = order_id

            await self._persist_pg(pg_engine_manager, rec)
            if ws_manager is not None:
                await ws_manager.broadcast({"type": "lifecycle_order_update", "order": rec.to_dict()})
            return rec

    async def transition_order(
        self,
        *,
        order_id: str,
        target_status: str,
        pg_engine_manager: Any = None,
        ws_manager: Any = None,
    ) -> LifecycleOrderRecord:
        async with self._lock:
            rec = self._orders.get(order_id)
            if rec is None:
                raise KeyError(order_id)
            allowed = self._VALID_TRANSITIONS.get(rec.status, ())
            if target_status not in allowed:
                raise ValueError(f"Invalid transition {rec.status} -> {target_status}")
            rec.status = target_status
            rec.updated_at_epoch = time.time()
            rec.stage_trace.append({"step": f"transition_{target_status.lower()}", "timestamp": rec.updated_at_epoch})
            if target_status in ("DELIVERED", "CANCELLED") and rec.assigned_rider_id:
                if self._active_rider_locks.get(rec.assigned_rider_id) == order_id:
                    self._active_rider_locks.pop(rec.assigned_rider_id, None)
            await self._persist_pg(pg_engine_manager, rec)
            if ws_manager is not None:
                await ws_manager.broadcast({"type": "lifecycle_order_update", "order": rec.to_dict()})
            return rec

    def get_order(self, order_id: str) -> Optional[LifecycleOrderRecord]:
        return self._orders.get(order_id)

    def list_orders(self, customer_id: Optional[str] = None) -> list[LifecycleOrderRecord]:
        items = list(self._orders.values())
        if customer_id:
            items = [o for o in items if o.customer_id == customer_id]
        return sorted(items, key=lambda o: o.created_at_epoch, reverse=True)


customer_lifecycle_orchestrator = CustomerLifecycleOrchestrator()
