"""Unified multi-item commerce, integer-paise pricing, and connected logistics orchestrator."""

from __future__ import annotations

import asyncio
import json
import math
import time
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Optional

from sqlalchemy import text

from core.advanced_routing import RoutingObjective, bidirectional_astar
from core.allocation import AllocationOrder, AllocationRider, AllocationStrategy, allocate_riders
from core.batching_vrp import BatchOrder, BatchRider, BatchingStrategy, optimize_batches
from core.catalogue import CAMPUS_DELIVERY_LOCATIONS
from core.dbscan import ClusterableOrder, dbscan_cluster_orders
from core.expanded_catalogue import (
    EXPANDED_MENU_ITEMS,
    EXPANDED_MENU_ITEM_MAP,
    EXPANDED_RESTAURANTS,
    EXPANDED_RESTAURANT_MAP,
)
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


def _haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2.0) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2.0) ** 2
    return round(2.0 * r * math.asin(min(1.0, math.sqrt(a))), 2)


def _delivery_metrics_for_coords(
    rest_lat: float,
    rest_lon: float,
    kpt_mins: int,
    ref_lat: float,
    ref_lon: float,
) -> dict[str, Any]:
    dist_km = _haversine_km(rest_lat, rest_lon, ref_lat, ref_lon)
    max_serviceable_km = 15.0
    serviceable = dist_km <= max_serviceable_km
    if dist_km <= 1.5:
        fee_paise = 1500
    elif dist_km <= 4.0:
        fee_paise = 2500
    elif dist_km <= 8.0:
        fee_paise = 3500
    else:
        fee_paise = 4900
    travel_mins = max(6, round(dist_km * 4.5))
    eta_mins = int(kpt_mins + travel_mins)
    return {
        "delivery_distance_km": dist_km,
        "estimated_delivery_mins": eta_mins,
        "delivery_fee_paise": fee_paise,
        "delivery_fee_inr": round(fee_paise / 100.0, 2),
        "serviceable": serviceable,
        "serviceability_reason": None if serviceable else f"Outside {int(max_serviceable_km)} km delivery radius ({dist_km} km away)",
    }


class CartValidationError(ValueError):
    """Raised when cart items, quantities, restaurant membership, or location are invalid."""


class UnifiedCommerceService:
    """Authoritative server-side catalogue, pricing, customer profile, and order aggregate service."""

    _VALID_TRANSITIONS = {
        "CONFIRMED": ("PREPARING", "OUT_FOR_DELIVERY", "CANCELLED"),
        "PREPARING": ("OUT_FOR_DELIVERY", "CANCELLED"),
        "OUT_FOR_DELIVERY": ("DELIVERED", "CANCELLED"),
        "DELIVERED": (),
        "CANCELLED": (),
    }

    def __init__(self) -> None:
        self._lock = asyncio.Lock()
        self._seeded_pg = False
        self._orders: dict[str, dict[str, Any]] = {}
        self._idempotency: dict[str, str] = {}
        self._rider_locks: dict[str, str] = {}
        self._profiles: dict[str, dict[str, Any]] = {}
        self._addresses: dict[str, list[dict[str, Any]]] = {}
        self._favorites: dict[str, set[str]] = {}

    async def ensure_pg_seeded(self, pg_engine_manager: Any) -> None:
        if pg_engine_manager is None or self._seeded_pg:
            return
        async with pg_engine_manager.engine.begin() as conn:
            # Ensure tables exist even if alembic wasn't run in an ephemeral test
            row = (
                await conn.execute(
                    text("SELECT to_regclass('public.commerce_restaurants')")
                )
            ).scalar()
            if row is None:
                return
            cnt = (await conn.execute(text("SELECT COUNT(*) FROM commerce_restaurants"))).scalar() or 0
            if cnt == 0:
                for r in EXPANDED_RESTAURANTS:
                    await conn.execute(
                        text(
                            """
                            INSERT INTO commerce_restaurants
                              (restaurant_id, name, cuisines_json, image_url, lat, lon, campus_zone_id, address,
                               estimated_kpt_mins, operating_hours, price_for_two_paise, rating_demo, promo_badge, is_veg_only, available)
                            VALUES
                              (:rid, :name, :cuisines, :img, :lat, :lon, :zone, :addr, :kpt, :hrs, :p2, :rat, :promo, :veg, :avail)
                            ON CONFLICT (restaurant_id) DO NOTHING
                            """
                        ),
                        {
                            "rid": r.restaurant_id,
                            "name": r.name,
                            "cuisines": json.dumps(list(r.cuisine_categories)),
                            "img": r.image_url,
                            "lat": r.lat,
                            "lon": r.lon,
                            "zone": r.campus_zone_id,
                            "addr": r.address,
                            "kpt": r.estimated_kpt_mins,
                            "hrs": r.operating_hours,
                            "p2": r.price_for_two_paise,
                            "rat": r.rating_demo,
                            "promo": r.promo_badge,
                            "veg": r.is_veg_only,
                            "avail": r.available,
                        },
                    )
                for m in EXPANDED_MENU_ITEMS:
                    await conn.execute(
                        text(
                            """
                            INSERT INTO commerce_menu_items
                              (item_id, restaurant_id, name, description, category, price_paise, image_url,
                               estimated_kpt_mins, freshness_limit_mins, freshness_profile, dietary_type, available,
                               variants_json, addons_json, rating_demo)
                            VALUES
                              (:iid, :rid, :name, :desc, :cat, :paise, :img, :kpt, :flim, :fprof, :diet, :avail, :vars, :adds, :rat)
                            ON CONFLICT (item_id) DO NOTHING
                            """
                        ),
                        {
                            "iid": m.item_id,
                            "rid": m.restaurant_id,
                            "name": m.name,
                            "desc": m.description,
                            "cat": m.category,
                            "paise": m.price_paise,
                            "img": m.image_url,
                            "kpt": m.estimated_kpt_mins,
                            "flim": m.freshness_limit_mins,
                            "fprof": m.freshness_profile,
                            "diet": m.dietary_type,
                            "avail": m.available,
                            "vars": json.dumps(m.to_dict()["variants"]),
                            "adds": json.dumps(m.to_dict()["addons"]),
                            "rat": m.rating_demo,
                        },
                    )
        self._seeded_pg = True

    def list_restaurants(
        self,
        *,
        search: Optional[str] = None,
        cuisine: Optional[str] = None,
        dietary: Optional[str] = None,
        veg_only: Optional[bool] = None,
        ref_lat: float = 17.5230,
        ref_lon: float = 78.6338,
    ) -> list[dict[str, Any]]:
        out = []
        q = (search or "").strip().lower()
        c = (cuisine or "").strip().lower()
        d = (dietary or "").strip().upper()
        for r in EXPANDED_RESTAURANTS:
            if veg_only and not r.is_veg_only:
                continue
            if c and not any(c in cu.lower() for cu in r.cuisine_categories):
                continue
            r_items = [m for m in EXPANDED_MENU_ITEMS if m.restaurant_id == r.restaurant_id]
            if d in ("VEG", "VEGAN", "NON_VEG"):
                if not any(m.dietary_type == d for m in r_items):
                    continue
            if q:
                match_r = q in r.name.lower() or any(q in cu.lower() for cu in r.cuisine_categories)
                match_m = any(q in m.name.lower() or q in m.category.lower() for m in r_items)
                if not (match_r or match_m):
                    continue
            d_dict = r.to_dict(ref_lat=ref_lat, ref_lon=ref_lon)
            d_dict.update(_delivery_metrics_for_coords(r.lat, r.lon, r.estimated_kpt_mins, ref_lat, ref_lon))
            d_dict["menu_count"] = len(r_items)
            out.append(d_dict)
        out.sort(key=lambda x: (not x["serviceable"], x["delivery_distance_km"], x["restaurant_id"]))
        return out

    def get_restaurant_detail(
        self,
        restaurant_id: str,
        *,
        ref_lat: float = 17.5230,
        ref_lon: float = 78.6338,
    ) -> Optional[dict[str, Any]]:
        r = EXPANDED_RESTAURANT_MAP.get(restaurant_id.strip())
        if r is None:
            return None
        items = [m.to_dict() for m in EXPANDED_MENU_ITEMS if m.restaurant_id == r.restaurant_id]
        categories = sorted({m["category"] for m in items})
        r_dict = r.to_dict(ref_lat=ref_lat, ref_lon=ref_lon)
        r_dict.update(_delivery_metrics_for_coords(r.lat, r.lon, r.estimated_kpt_mins, ref_lat, ref_lon))
        return {
            "restaurant": r_dict,
            "menu": items,
            "categories": categories,
            "total_items": len(items),
        }

    def list_categories(self) -> list[dict[str, Any]]:
        counts: dict[str, int] = {}
        for m in EXPANDED_MENU_ITEMS:
            counts[m.category] = counts.get(m.category, 0) + 1
        return [{"name": k, "item_count": v} for k, v in sorted(counts.items())]

    def quote_cart(
        self,
        *,
        restaurant_id: str,
        items: list[dict[str, Any]],
        delivery_mode: str = "IMMEDIATE",
        promo_code: Optional[str] = None,
        destination_lat: Optional[float] = None,
        destination_lon: Optional[float] = None,
    ) -> dict[str, Any]:
        rest = EXPANDED_RESTAURANT_MAP.get((restaurant_id or "").strip())
        if rest is None:
            raise CartValidationError(f"Unknown restaurant_id: {restaurant_id}")
        if not items:
            raise CartValidationError("Cart must contain at least one item")

        normalized_lines: list[dict[str, Any]] = []
        subtotal_paise = 0
        max_kpt = 0.0
        strictest_freshness = 60.0

        for idx, raw in enumerate(items):
            item_id = str(raw.get("item_id") or "").strip()
            qty = raw.get("quantity", 1)
            if not isinstance(qty, int) or isinstance(qty, bool) or qty < 1 or qty > 20:
                raise CartValidationError(f"Invalid quantity for item {item_id or idx}: must be integer 1..20")
            menu_item = EXPANDED_MENU_ITEM_MAP.get(item_id)
            if menu_item is None:
                raise CartValidationError(f"Unknown menu item: {item_id}")
            if menu_item.restaurant_id != rest.restaurant_id:
                raise CartValidationError(
                    f"Item {item_id} belongs to {menu_item.restaurant_id}, not {rest.restaurant_id}"
                )
            if not menu_item.available:
                raise CartValidationError(f"Item {menu_item.name} is currently unavailable")

            variant_id = raw.get("variant_id")
            variant_name = "Regular"
            variant_delta = 0
            if variant_id:
                v_match = next((v for v in menu_item.variants if v.variant_id == variant_id), None)
                if v_match is None:
                    raise CartValidationError(f"Invalid variant_id {variant_id} for {item_id}")
                variant_name = v_match.name
                variant_delta = v_match.price_delta_paise

            addon_ids = raw.get("addon_ids") or []
            selected_addons: list[dict[str, Any]] = []
            addon_total = 0
            for aid in addon_ids:
                a_match = next((a for a in menu_item.addons if a.addon_id == aid), None)
                if a_match is None:
                    raise CartValidationError(f"Invalid addon_id {aid} for {item_id}")
                selected_addons.append({"addon_id": a_match.addon_id, "name": a_match.name, "price_paise": a_match.price_paise})
                addon_total += a_match.price_paise

            unit_paise = menu_item.price_paise + variant_delta + addon_total
            line_paise = unit_paise * qty
            subtotal_paise += line_paise
            max_kpt = max(max_kpt, menu_item.estimated_kpt_mins)
            strictest_freshness = min(strictest_freshness, menu_item.freshness_limit_mins)

            normalized_lines.append(
                {
                    "line_id": f"line_{idx + 1}_{uuid.uuid4().hex[:6]}",
                    "item_id": menu_item.item_id,
                    "item_name": menu_item.name,
                    "category": menu_item.category,
                    "freshness_profile": menu_item.freshness_profile,
                    "dietary_type": menu_item.dietary_type,
                    "image_url": menu_item.image_url,
                    "quantity": qty,
                    "unit_price_paise": unit_paise,
                    "unit_price_inr": round(unit_paise / 100.0, 2),
                    "line_total_paise": line_paise,
                    "line_total_inr": round(line_paise / 100.0, 2),
                    "variant_id": variant_id,
                    "variant_name": variant_name,
                    "addons": selected_addons,
                    "special_instructions": str(raw.get("special_instructions") or "")[:200],
                    "estimated_kpt_mins": menu_item.estimated_kpt_mins,
                }
            )

        mode = (delivery_mode or "IMMEDIATE").upper()
        if mode not in ("IMMEDIATE", "SCHEDULED", "POOLED"):
            raise CartValidationError(f"Unsupported delivery_mode: {delivery_mode}")

        promo = (promo_code or "").strip().upper()
        discount_paise = 0
        if promo == "ZEST20" and subtotal_paise >= 19900:
            discount_paise = min(8000, round(subtotal_paise * 0.20))
        elif promo == "CAMPUS50" and subtotal_paise >= 24900:
            discount_paise = 5000
        elif mode == "POOLED":
            discount_paise = min(1500, subtotal_paise)

        if destination_lat is not None and destination_lon is not None:
            metrics = _delivery_metrics_for_coords(
                rest.lat, rest.lon, rest.estimated_kpt_mins, float(destination_lat), float(destination_lon)
            )
            if not metrics["serviceable"]:
                raise CartValidationError(
                    metrics["serviceability_reason"] or "Selected address is outside delivery range"
                )
            base_fee_paise = int(metrics["delivery_fee_paise"])
            dist_km = float(metrics["delivery_distance_km"])
            est_mins = int(metrics["estimated_delivery_mins"])
        else:
            base_fee_paise = 2500
            dist_km = 1.5
            est_mins = int(rest.estimated_kpt_mins + 8)

        if subtotal_paise >= 29900 and dist_km <= 8.0:
            delivery_fee_paise = 0
        elif mode == "POOLED":
            delivery_fee_paise = max(1000, base_fee_paise - 1000)
        else:
            delivery_fee_paise = base_fee_paise

        platform_fee_paise = 500
        taxable = max(0, subtotal_paise - discount_paise)
        tax_paise = round(taxable * 0.05)
        total_paise = taxable + delivery_fee_paise + platform_fee_paise + tax_paise

        return {
            "restaurant_id": rest.restaurant_id,
            "restaurant_name": rest.name,
            "delivery_mode": mode,
            "promo_code": promo or None,
            "delivery_distance_km": dist_km,
            "estimated_delivery_mins": est_mins,
            "serviceable": True,
            "items": normalized_lines,
            "pricing": {
                "subtotal_paise": subtotal_paise,
                "subtotal_inr": round(subtotal_paise / 100.0, 2),
                "discount_paise": discount_paise,
                "discount_inr": round(discount_paise / 100.0, 2),
                "delivery_fee_paise": delivery_fee_paise,
                "delivery_fee_inr": round(delivery_fee_paise / 100.0, 2),
                "platform_fee_paise": platform_fee_paise,
                "platform_fee_inr": round(platform_fee_paise / 100.0, 2),
                "tax_paise": tax_paise,
                "tax_inr": round(tax_paise / 100.0, 2),
                "total_paise": total_paise,
                "total_inr": round(total_paise / 100.0, 2),
                "is_demo_pricing": True,
            },
            "max_kpt_mins": max_kpt,
            "strictest_freshness_mins": strictest_freshness,
        }

    async def create_order(
        self,
        *,
        customer_id: str,
        restaurant_id: str,
        items: list[dict[str, Any]],
        destination_lat: float,
        destination_lon: float,
        destination_label: str,
        delivery_mode: str = "IMMEDIATE",
        payment_method: str = "COD_SIMULATED",
        promo_code: Optional[str] = None,
        scheduled_target_iso: Optional[str] = None,
        idempotency_key: Optional[str] = None,
        pg_engine_manager: Any = None,
        ws_manager: Any = None,
    ) -> dict[str, Any]:
        if not (-90.0 <= destination_lat <= 90.0 and -180.0 <= destination_lon <= 180.0):
            raise CartValidationError("Invalid delivery coordinates")
        if abs(destination_lat) < 0.01 and abs(destination_lon) < 0.01:
            raise CartValidationError("Invalid delivery location coordinates")

        pm = (payment_method or "COD_SIMULATED").upper()
        if pm not in ("COD_SIMULATED", "DIGITAL_SIMULATED"):
            raise CartValidationError(f"Unsupported simulated payment method: {payment_method}")

        async with self._lock:
            await self.ensure_pg_seeded(pg_engine_manager)

            if idempotency_key and idempotency_key in self._idempotency:
                existing_id = self._idempotency[idempotency_key]
                if existing_id in self._orders:
                    return self._orders[existing_id]
            if idempotency_key and pg_engine_manager is not None:
                async with pg_engine_manager.engine.connect() as conn:
                    row = (
                        await conn.execute(
                            text("SELECT payload_json FROM unified_orders WHERE idempotency_key = :ik"),
                            {"ik": idempotency_key},
                        )
                    ).first()
                    if row is not None:
                        rec = json.loads(row[0])
                        self._orders[rec["order_id"]] = rec
                        self._idempotency[idempotency_key] = rec["order_id"]
                        return rec

            quote = self.quote_cart(
                restaurant_id=restaurant_id,
                items=items,
                delivery_mode=delivery_mode,
                promo_code=promo_code,
                destination_lat=destination_lat,
                destination_lon=destination_lon,
            )
            rest = EXPANDED_RESTAURANT_MAP[quote["restaurant_id"]]
            order_id = f"ZFO-{uuid.uuid4().hex[:8].upper()}"

            # ML Prep & ETA prediction
            with start_span("unified_order.ml_predict", {"order_id": order_id}):
                ml_inference_service.load()
                total_qty = sum(i["quantity"] for i in quote["items"])
                first_prof = quote["items"][0]["freshness_profile"]
                ml_res = ml_inference_service.predict_single(
                    {
                        "road_distance_km": 2.6,
                        "estimated_prep_mins": float(quote["max_kpt_mins"]),
                        "food_category": first_prof,
                        "hour_of_day": 13,
                        "traffic_factor": 1.15,
                        "weather_severity": 0.1,
                    }
                )
                pred_prep = float(getattr(ml_res, "predicted_prep_mins", quote["max_kpt_mins"])) + max(0, total_qty - 1) * 0.8
                pred_eta = float(getattr(ml_res, "predicted_eta_mins", pred_prep + 10.0))

            # Reverse KOT scheduling when SCHEDULED
            kitchen_release_iso: Optional[str] = None
            if quote["delivery_mode"] == "SCHEDULED":
                if not scheduled_target_iso:
                    raise CartValidationError("scheduled_target_iso is required for SCHEDULED orders")
                try:
                    target_dt = datetime.fromisoformat(scheduled_target_iso.replace("Z", "+00:00"))
                except ValueError as exc:
                    raise CartValidationError("Invalid scheduled_target_iso format") from exc
                transit_est = max(6.0, pred_eta - pred_prep)
                release_dt = target_dt - timedelta(minutes=pred_prep + transit_est)
                kitchen_release_iso = release_dt.isoformat()

            # Campus Pooling + Conditional DBSCAN / OR-Tools vs Hungarian allocation
            active_peers = [
                o for o in self._orders.values() if o["status"] in ("CONFIRMED", "PREPARING")
            ]
            pooling_eligible = quote["delivery_mode"] == "POOLED" or len(active_peers) >= 1
            batch_id: Optional[str] = None
            strategy_selected = "HUNGARIAN_SINGLE"
            assigned_rider_id: Optional[str] = None

            candidate_pool = [
                AllocationRider(rider_id="R-ZF-101", lat=17.5162, lon=78.6270, available=True),
                AllocationRider(rider_id="R-ZF-102", lat=17.5190, lon=78.6305, available=True),
                AllocationRider(rider_id="R-ZF-103", lat=17.5140, lon=78.6245, available=True),
                AllocationRider(rider_id="R-ZF-104", lat=17.5205, lon=78.6315, available=True),
            ]
            locked_riders = set(self._rider_locks.keys())
            if pg_engine_manager is not None:
                async with pg_engine_manager.engine.connect() as conn:
                    has_tbl = (await conn.execute(text("SELECT to_regclass('public.unified_orders')"))).scalar()
                    if has_tbl is not None:
                        rrows = (
                            await conn.execute(
                                text(
                                    "SELECT DISTINCT assigned_rider_id FROM unified_orders "
                                    "WHERE assigned_rider_id IS NOT NULL "
                                    "AND status IN ('CONFIRMED', 'PREPARING', 'OUT_FOR_DELIVERY')"
                                )
                            )
                        ).all()
                        locked_riders.update(str(r[0]) for r in rrows if r[0])

            unlocked = [r for r in candidate_pool if r.rider_id not in locked_riders]

            if not unlocked:
                strategy_selected = "QUEUED_NO_AVAILABLE_RIDER"
            elif pooling_eligible and active_peers:
                pts = [
                    ClusterableOrder(
                        order_id=o["order_id"],
                        pickup_lat=rest.lat,
                        pickup_lon=rest.lon,
                        delivery_lat=o["destination"]["lat"],
                        delivery_lon=o["destination"]["lon"],
                    )
                    for o in active_peers[-4:]
                ] + [
                    ClusterableOrder(
                        order_id=order_id,
                        pickup_lat=rest.lat,
                        pickup_lon=rest.lon,
                        delivery_lat=destination_lat,
                        delivery_lon=destination_lon,
                    )
                ]
                clusters = dbscan_cluster_orders(pts, eps_km=2.0, min_samples=2)
                if clusters.clusters:
                    vrp_orders = [
                        BatchOrder(
                            order_id=p.order_id,
                            pickup_lat=p.pickup_lat,
                            pickup_lon=p.pickup_lon,
                            delivery_lat=p.delivery_lat,
                            delivery_lon=p.delivery_lon,
                        )
                        for p in pts[:3]
                    ]
                    vrp_riders = [BatchRider(rider_id=r.rider_id, lat=r.lat, lon=r.lon, vehicle_capacity=3) for r in unlocked[:2]]
                    vrp_res = optimize_batches(vrp_riders, vrp_orders, strategy=BatchingStrategy.OR_TOOLS_VRP)
                    if vrp_res.routes:
                        assigned_rider_id = vrp_res.routes[0].rider_id
                        batch_id = getattr(vrp_res.routes[0], "batch_id", f"BATCH-{uuid.uuid4().hex[:6].upper()}")
                        strategy_selected = "DBSCAN_OR_TOOLS_BATCH"

            if unlocked and not assigned_rider_id:
                alloc_res = allocate_riders(
                    unlocked,
                    [
                        AllocationOrder(
                            order_id=order_id,
                            restaurant_lat=rest.lat,
                            restaurant_lon=rest.lon,
                            customer_lat=destination_lat,
                            customer_lon=destination_lon,
                        )
                    ],
                    strategy=AllocationStrategy.HUNGARIAN,
                )
                if alloc_res.assignments:
                    assigned_rider_id = alloc_res.assignments[0].rider_id

            if assigned_rider_id:
                self._rider_locks[assigned_rider_id] = order_id

            # Multi-item freshness (evaluate all item profiles, keep strictest quality score)
            transit_mins = max(5.0, pred_eta - pred_prep)
            min_fresh = 1.0
            for line in quote["items"]:
                qa = assess_order_quality(
                    order_id=order_id,
                    category=line["freshness_profile"],
                    post_ready_wait_mins=2.0,
                    transit_mins=transit_mins,
                )
                min_fresh = min(min_fresh, float(qa.quality_at_delivery))

            # Road-network routing
            net = _get_road_network()
            src_n, _ = net.snap_coordinate(rest.lat, rest.lon)
            dst_n, _ = net.snap_coordinate(destination_lat, destination_lon)
            route_res = bidirectional_astar(net, src_n.node_id, dst_n.node_id, objective=RoutingObjective.FASTEST_TIME)
            route_km = round(float(route_res.total_distance_meters) / 1000.0, 3)
            raw_pts = [[round(rest.lat, 6), round(rest.lon, 6)]]
            for nid in getattr(route_res, "path_nodes", ()) or ():
                node = net.nodes.get(nid)
                if node is not None:
                    raw_pts.append([round(float(node.lat), 6), round(float(node.lon), 6)])
            raw_pts.append([round(float(destination_lat), 6), round(float(destination_lon), 6)])
            route_coords: list[list[float]] = []
            for pt in raw_pts:
                if not route_coords or route_coords[-1] != pt:
                    route_coords.append(pt)
            if len(route_coords) < 2:
                route_coords = [
                    [round(rest.lat, 6), round(rest.lon, 6)],
                    [round(float(destination_lat), 6), round(float(destination_lon), 6)],
                ]

            now_ts = time.time()
            pay_status = "SIMULATED_PAID" if pm == "DIGITAL_SIMULATED" else "COD_PENDING"
            payment_rec = {
                "payment_id": f"PAY-{uuid.uuid4().hex[:8].upper()}",
                "method": pm,
                "amount_paise": quote["pricing"]["total_paise"],
                "status": pay_status,
                "simulated_ref": f"SIMREF-{uuid.uuid4().hex[:8].upper()}",
            }

            order_doc: dict[str, Any] = {
                "order_id": order_id,
                "customer_id": customer_id,
                "restaurant_id": rest.restaurant_id,
                "restaurant_name": rest.name,
                "status": "CONFIRMED",
                "delivery_mode": quote["delivery_mode"],
                "payment": payment_rec,
                "idempotency_key": idempotency_key,
                "items": quote["items"],
                "pricing": quote["pricing"],
                "destination": {
                    "label": destination_label,
                    "lat": destination_lat,
                    "lon": destination_lon,
                },
                "logistics": {
                    "assigned_rider_id": assigned_rider_id,
                    "batch_id": batch_id,
                    "strategy_selected": strategy_selected,
                    "predicted_prep_mins": round(pred_prep, 1),
                    "predicted_eta_mins": round(pred_eta, 1),
                    "freshness_score": round(min_fresh, 4),
                    "route_distance_km": route_km,
                    "restaurant_coords": [round(rest.lat, 6), round(rest.lon, 6)],
                    "route_coords": route_coords,
                    "pooling_eligible": pooling_eligible,
                    "scheduled_target_iso": scheduled_target_iso,
                    "kitchen_release_iso": kitchen_release_iso,
                    "simulated": True,
                },
                "timeline": [
                    {"status": "CONFIRMED", "timestamp": now_ts, "note": "Order validated & logistics planned (simulated)"}
                ],
                "created_at_epoch": now_ts,
                "updated_at_epoch": now_ts,
            }

            if pg_engine_manager is not None:
                await self._persist_order_pg(pg_engine_manager, order_doc)

            self._orders[order_id] = order_doc
            if idempotency_key:
                self._idempotency[idempotency_key] = order_id

            metrics_registry.record_solver(strategy_selected.lower(), "ok", 1.0)
            if ws_manager is not None:
                await ws_manager.broadcast(
                    {
                        "type": "unified_order_event",
                        "order_id": order_id,
                        "customer_id": customer_id,
                        "status": "CONFIRMED",
                        "restaurant_name": rest.name,
                        "assigned_rider_id": assigned_rider_id,
                        "simulated": True,
                    }
                )
            return order_doc

    async def _persist_order_pg(self, pg_engine_manager: Any, doc: dict[str, Any]) -> None:
        async with pg_engine_manager.engine.begin() as conn:
            row = (await conn.execute(text("SELECT to_regclass('public.unified_orders')"))).scalar()
            if row is None:
                return
            p = doc["pricing"]
            l = doc["logistics"]
            await conn.execute(
                text(
                    """
                    INSERT INTO unified_orders
                      (order_id, customer_id, restaurant_id, restaurant_name, status, delivery_mode,
                       payment_method, payment_status, idempotency_key, subtotal_paise, discount_paise,
                       delivery_fee_paise, platform_fee_paise, tax_paise, total_paise, assigned_rider_id,
                       batch_id, strategy_selected, predicted_prep_mins, predicted_eta_mins, freshness_score,
                       route_distance_km, pooling_eligible, scheduled_target_iso, kitchen_release_iso,
                       destination_json, payload_json, created_at_epoch, updated_at_epoch)
                    VALUES
                      (:oid, :cid, :rid, :rname, :st, :dmode, :pm, :pst, :ik, :sub, :disc, :dfee, :pfee, :tax, :tot,
                       :rider, :bid, :strat, :prep, :eta, :fresh, :dist, :pool, :starget, :krel, :dest, :payload, :cat, :uat)
                    ON CONFLICT (order_id) DO UPDATE SET
                      status = EXCLUDED.status,
                      assigned_rider_id = EXCLUDED.assigned_rider_id,
                      payload_json = EXCLUDED.payload_json,
                      updated_at_epoch = EXCLUDED.updated_at_epoch
                    """
                ),
                {
                    "oid": doc["order_id"],
                    "cid": doc["customer_id"],
                    "rid": doc["restaurant_id"],
                    "rname": doc["restaurant_name"],
                    "st": doc["status"],
                    "dmode": doc["delivery_mode"],
                    "pm": doc["payment"]["method"],
                    "pst": doc["payment"]["status"],
                    "ik": doc["idempotency_key"],
                    "sub": p["subtotal_paise"],
                    "disc": p["discount_paise"],
                    "dfee": p["delivery_fee_paise"],
                    "pfee": p["platform_fee_paise"],
                    "tax": p["tax_paise"],
                    "tot": p["total_paise"],
                    "rider": l["assigned_rider_id"],
                    "bid": l["batch_id"],
                    "strat": l["strategy_selected"],
                    "prep": l["predicted_prep_mins"],
                    "eta": l["predicted_eta_mins"],
                    "fresh": l["freshness_score"],
                    "dist": l["route_distance_km"],
                    "pool": l["pooling_eligible"],
                    "starget": l["scheduled_target_iso"],
                    "krel": l["kitchen_release_iso"],
                    "dest": json.dumps(doc["destination"]),
                    "payload": json.dumps(doc),
                    "cat": doc["created_at_epoch"],
                    "uat": doc["updated_at_epoch"],
                },
            )
            for item in doc["items"]:
                await conn.execute(
                    text(
                        """
                        INSERT INTO unified_order_items
                          (line_id, order_id, item_id, item_name, quantity, unit_price_paise, line_total_paise,
                           variant_name, addons_json, special_instructions)
                        VALUES
                          (:lid, :oid, :iid, :iname, :qty, :up, :lt, :vname, :addons, :inst)
                        ON CONFLICT (line_id) DO NOTHING
                        """
                    ),
                    {
                        "lid": item["line_id"],
                        "oid": doc["order_id"],
                        "iid": item["item_id"],
                        "iname": item["item_name"],
                        "qty": item["quantity"],
                        "up": item["unit_price_paise"],
                        "lt": item["line_total_paise"],
                        "vname": item["variant_name"],
                        "addons": json.dumps(item["addons"]),
                        "inst": item["special_instructions"],
                    },
                )
            await conn.execute(
                text(
                    """
                    INSERT INTO payment_simulations
                      (payment_id, order_id, method, amount_paise, status, simulated_ref, created_at_epoch)
                    VALUES
                      (:pid, :oid, :m, :amt, :st, :ref, :ts)
                    ON CONFLICT (payment_id) DO NOTHING
                    """
                ),
                {
                    "pid": doc["payment"]["payment_id"],
                    "oid": doc["order_id"],
                    "m": doc["payment"]["method"],
                    "amt": doc["payment"]["amount_paise"],
                    "st": doc["payment"]["status"],
                    "ref": doc["payment"]["simulated_ref"],
                    "ts": doc["created_at_epoch"],
                },
            )

    async def transition_order(
        self,
        *,
        order_id: str,
        target_status: str,
        pg_engine_manager: Any = None,
        ws_manager: Any = None,
    ) -> dict[str, Any]:
        async with self._lock:
            doc = await self.get_order(order_id, pg_engine_manager=pg_engine_manager)
            if doc is None:
                raise KeyError(order_id)
            t = target_status.upper()
            if t not in self._VALID_TRANSITIONS.get(doc["status"], ()):
                raise CartValidationError(f"Invalid transition {doc['status']} -> {t}")
            doc["status"] = t
            doc["updated_at_epoch"] = time.time()
            doc["timeline"].append({"status": t, "timestamp": doc["updated_at_epoch"], "note": f"Order {t.lower()} (simulated)"})
            if t in ("DELIVERED", "CANCELLED"):
                rider = doc["logistics"].get("assigned_rider_id")
                if rider and self._rider_locks.get(rider) == order_id:
                    self._rider_locks.pop(rider, None)
            if pg_engine_manager is not None:
                await self._persist_order_pg(pg_engine_manager, doc)
            self._orders[order_id] = doc
            if ws_manager is not None:
                await ws_manager.broadcast(
                    {
                        "type": "unified_order_event",
                        "order_id": order_id,
                        "customer_id": doc["customer_id"],
                        "status": t,
                        "simulated": True,
                    }
                )
            return doc

    def overlay_sim_order(self, doc: dict[str, Any], sim_order: Any) -> dict[str, Any]:
        if sim_order is None:
            return doc
        state_val = sim_order.state.value if hasattr(sim_order.state, "value") else str(sim_order.state)
        status_map = {
            "SCHEDULED_HOLD": "CONFIRMED",
            "KOT_FIRED_PREPARING": "PREPARING",
            "READY_FOR_PICKUP": "PREPARING",
            "PICKED_UP": "OUT_FOR_DELIVERY",
            "OUT_FOR_DELIVERY": "OUT_FOR_DELIVERY",
            "DELIVERED": "DELIVERED",
            "CANCELLED": "CANCELLED",
        }
        mapped = status_map.get(state_val, doc.get("status", "CONFIRMED"))
        if mapped != doc.get("status"):
            doc["status"] = mapped
            doc["updated_at_epoch"] = time.time()
            tl = doc.setdefault("timeline", [])
            if not any(t.get("status") == mapped for t in tl):
                tl.append({"status": mapped, "timestamp": time.time(), "note": f"Simulation state: {state_val}"})
        log = doc.setdefault("logistics", {})
        if getattr(sim_order, "rider_id", None):
            log["sim_rider_id"] = sim_order.rider_id
        log["sim_state"] = state_val
        log["kpt_remaining_mins"] = round(float(getattr(sim_order, "kpt_remaining_mins", 0.0)), 2)
        if getattr(sim_order, "is_pooled", False):
            log["is_pooled"] = True
        return doc

    async def get_order(self, order_id: str, *, pg_engine_manager: Any = None) -> Optional[dict[str, Any]]:
        if pg_engine_manager is not None:
            async with pg_engine_manager.engine.connect() as conn:
                has_tbl = (await conn.execute(text("SELECT to_regclass('public.unified_orders')"))).scalar()
                if has_tbl is not None:
                    row = (
                        await conn.execute(
                            text("SELECT payload_json FROM unified_orders WHERE order_id = :oid"),
                            {"oid": order_id},
                        )
                    ).first()
                    if row is not None:
                        doc = json.loads(row[0])
                        self._orders[order_id] = doc
                        return doc
        return self._orders.get(order_id)

    async def list_orders(
        self,
        *,
        customer_id: Optional[str] = None,
        pg_engine_manager: Any = None,
    ) -> list[dict[str, Any]]:
        if pg_engine_manager is not None:
            async with pg_engine_manager.engine.connect() as conn:
                has_tbl = (await conn.execute(text("SELECT to_regclass('public.unified_orders')"))).scalar()
                if has_tbl is not None:
                    sql = "SELECT payload_json FROM unified_orders"
                    params: dict[str, Any] = {}
                    if customer_id:
                        sql += " WHERE customer_id = :cid"
                        params["cid"] = customer_id
                    sql += " ORDER BY created_at_epoch DESC LIMIT 100"
                    rows = (await conn.execute(text(sql), params)).all()
                    return [json.loads(r[0]) for r in rows]
        items = list(self._orders.values())
        if customer_id:
            items = [o for o in items if o["customer_id"] == customer_id]
        return sorted(items, key=lambda o: o["created_at_epoch"], reverse=True)

    # Customer Profile, Saved Addresses & Favorites
    async def get_profile(
        self, customer_id: str, email: str = "", *, pg_engine_manager: Any = None
    ) -> dict[str, Any]:
        if pg_engine_manager is not None:
            async with pg_engine_manager.engine.begin() as conn:
                has_tbl = (await conn.execute(text("SELECT to_regclass('public.customer_profiles')"))).scalar()
                if has_tbl is not None:
                    row = (
                        await conn.execute(
                            text(
                                "SELECT customer_id, email, full_name, phone, dietary_preference "
                                "FROM customer_profiles WHERE customer_id = :cid"
                            ),
                            {"cid": customer_id},
                        )
                    ).first()
                    if row is not None:
                        prof = {
                            "customer_id": row[0],
                            "email": row[1],
                            "full_name": row[2],
                            "phone": row[3],
                            "dietary_preference": row[4],
                        }
                        self._profiles[customer_id] = prof
                        return prof
                    default_prof = {
                        "customer_id": customer_id,
                        "email": email or f"{customer_id.lower()}@zestflow.local",
                        "full_name": "ZestFlow Campus Customer",
                        "phone": "+91-90000-00000",
                        "dietary_preference": "ALL",
                    }
                    await conn.execute(
                        text(
                            "INSERT INTO customer_profiles (customer_id, email, full_name, phone, dietary_preference) "
                            "VALUES (:cid, :email, :fn, :ph, :dp) ON CONFLICT (customer_id) DO NOTHING"
                        ),
                        {
                            "cid": default_prof["customer_id"],
                            "email": default_prof["email"],
                            "fn": default_prof["full_name"],
                            "ph": default_prof["phone"],
                            "dp": default_prof["dietary_preference"],
                        },
                    )
                    self._profiles[customer_id] = default_prof
                    return default_prof

        if customer_id not in self._profiles:
            self._profiles[customer_id] = {
                "customer_id": customer_id,
                "email": email or f"{customer_id.lower()}@zestflow.local",
                "full_name": "ZestFlow Campus Customer",
                "phone": "+91-90000-00000",
                "dietary_preference": "ALL",
            }
        return self._profiles[customer_id]

    async def update_profile(
        self, customer_id: str, updates: dict[str, Any], *, pg_engine_manager: Any = None
    ) -> dict[str, Any]:
        prof = await self.get_profile(customer_id, pg_engine_manager=pg_engine_manager)
        for k in ("full_name", "phone", "dietary_preference"):
            if k in updates and updates[k] is not None:
                prof[k] = str(updates[k])
        if pg_engine_manager is not None:
            async with pg_engine_manager.engine.begin() as conn:
                has_tbl = (await conn.execute(text("SELECT to_regclass('public.customer_profiles')"))).scalar()
                if has_tbl is not None:
                    await conn.execute(
                        text(
                            "UPDATE customer_profiles SET full_name = :fn, phone = :ph, dietary_preference = :dp "
                            "WHERE customer_id = :cid"
                        ),
                        {
                            "cid": customer_id,
                            "fn": prof["full_name"],
                            "ph": prof["phone"],
                            "dp": prof["dietary_preference"],
                        },
                    )
        return prof

    async def list_addresses(
        self, customer_id: str, *, pg_engine_manager: Any = None
    ) -> list[dict[str, Any]]:
        if pg_engine_manager is not None:
            async with pg_engine_manager.engine.begin() as conn:
                has_tbl = (await conn.execute(text("SELECT to_regclass('public.customer_addresses')"))).scalar()
                if has_tbl is not None:
                    rows = (
                        await conn.execute(
                            text(
                                "SELECT address_id, label, display_address, lat, lon, campus_zone_id, is_default "
                                "FROM customer_addresses WHERE customer_id = :cid ORDER BY is_default DESC, address_id ASC"
                            ),
                            {"cid": customer_id},
                        )
                    ).all()
                    if rows:
                        return [
                            {
                                "address_id": r[0],
                                "label": r[1],
                                "display_address": r[2],
                                "lat": float(r[3]),
                                "lon": float(r[4]),
                                "campus_zone_id": r[5],
                                "is_default": bool(r[6]),
                            }
                            for r in rows
                        ]
                    seeded = [
                        {
                            "address_id": f"ADDR_{customer_id}_{loc.location_id}",
                            "label": loc.gate_name,
                            "display_address": loc.display_address,
                            "lat": loc.coords[0],
                            "lon": loc.coords[1],
                            "campus_zone_id": loc.campus_zone_id,
                            "is_default": idx == 0,
                        }
                        for idx, loc in enumerate(CAMPUS_DELIVERY_LOCATIONS[:3])
                    ]
                    for a in seeded:
                        await conn.execute(
                            text(
                                "INSERT INTO customer_addresses "
                                "(address_id, customer_id, label, display_address, lat, lon, campus_zone_id, is_default) "
                                "VALUES (:aid, :cid, :lbl, :disp, :lat, :lon, :zone, :def) ON CONFLICT (address_id) DO NOTHING"
                            ),
                            {
                                "aid": a["address_id"],
                                "cid": customer_id,
                                "lbl": a["label"],
                                "disp": a["display_address"],
                                "lat": a["lat"],
                                "lon": a["lon"],
                                "zone": a["campus_zone_id"],
                                "def": a["is_default"],
                            },
                        )
                    return seeded

        if customer_id not in self._addresses:
            self._addresses[customer_id] = [
                {
                    "address_id": f"ADDR_{loc.location_id}",
                    "label": loc.gate_name,
                    "display_address": loc.display_address,
                    "lat": loc.coords[0],
                    "lon": loc.coords[1],
                    "campus_zone_id": loc.campus_zone_id,
                    "is_default": idx == 0,
                }
                for idx, loc in enumerate(CAMPUS_DELIVERY_LOCATIONS[:3])
            ]
        return self._addresses[customer_id]

    async def add_address(
        self, customer_id: str, addr: dict[str, Any], *, pg_engine_manager: Any = None
    ) -> dict[str, Any]:
        addrs = await self.list_addresses(customer_id, pg_engine_manager=pg_engine_manager)
        new_addr = {
            "address_id": f"ADDR_{uuid.uuid4().hex[:8].upper()}",
            "label": str(addr.get("label") or "Saved Gate"),
            "display_address": str(addr.get("display_address") or "Campus Zone, Keesara"),
            "lat": float(addr["lat"]),
            "lon": float(addr["lon"]),
            "campus_zone_id": str(addr.get("campus_zone_id") or "ZONE_ACADEMIC_CORE"),
            "is_default": bool(addr.get("is_default", False)),
        }
        if pg_engine_manager is not None:
            async with pg_engine_manager.engine.begin() as conn:
                has_tbl = (await conn.execute(text("SELECT to_regclass('public.customer_addresses')"))).scalar()
                if has_tbl is not None:
                    if new_addr["is_default"]:
                        await conn.execute(
                            text("UPDATE customer_addresses SET is_default = false WHERE customer_id = :cid"),
                            {"cid": customer_id},
                        )
                    await conn.execute(
                        text(
                            "INSERT INTO customer_addresses "
                            "(address_id, customer_id, label, display_address, lat, lon, campus_zone_id, is_default) "
                            "VALUES (:aid, :cid, :lbl, :disp, :lat, :lon, :zone, :def)"
                        ),
                        {
                            "aid": new_addr["address_id"],
                            "cid": customer_id,
                            "lbl": new_addr["label"],
                            "disp": new_addr["display_address"],
                            "lat": new_addr["lat"],
                            "lon": new_addr["lon"],
                            "zone": new_addr["campus_zone_id"],
                            "def": new_addr["is_default"],
                        },
                    )
                    return new_addr
        if new_addr["is_default"]:
            for a in addrs:
                a["is_default"] = False
        addrs.append(new_addr)
        return new_addr

    async def list_favorites(self, customer_id: str, *, pg_engine_manager: Any = None) -> list[str]:
        if pg_engine_manager is not None:
            async with pg_engine_manager.engine.connect() as conn:
                has_tbl = (await conn.execute(text("SELECT to_regclass('public.customer_favorites')"))).scalar()
                if has_tbl is not None:
                    rows = (
                        await conn.execute(
                            text("SELECT restaurant_id FROM customer_favorites WHERE customer_id = :cid ORDER BY restaurant_id"),
                            {"cid": customer_id},
                        )
                    ).all()
                    return [str(r[0]) for r in rows]
        return sorted(self._favorites.get(customer_id, set()))

    async def toggle_favorite(
        self, customer_id: str, restaurant_id: str, *, pg_engine_manager: Any = None
    ) -> dict[str, Any]:
        if pg_engine_manager is not None:
            async with pg_engine_manager.engine.begin() as conn:
                has_tbl = (await conn.execute(text("SELECT to_regclass('public.customer_favorites')"))).scalar()
                if has_tbl is not None:
                    existing = (
                        await conn.execute(
                            text(
                                "SELECT 1 FROM customer_favorites "
                                "WHERE customer_id = :cid AND restaurant_id = :rid"
                            ),
                            {"cid": customer_id, "rid": restaurant_id},
                        )
                    ).first()
                    if existing is not None:
                        await conn.execute(
                            text(
                                "DELETE FROM customer_favorites "
                                "WHERE customer_id = :cid AND restaurant_id = :rid"
                            ),
                            {"cid": customer_id, "rid": restaurant_id},
                        )
                        is_fav = False
                    else:
                        await conn.execute(
                            text(
                                "INSERT INTO customer_favorites (customer_id, restaurant_id) "
                                "VALUES (:cid, :rid) ON CONFLICT DO NOTHING"
                            ),
                            {"cid": customer_id, "rid": restaurant_id},
                        )
                        is_fav = True
                    rows = (
                        await conn.execute(
                            text("SELECT restaurant_id FROM customer_favorites WHERE customer_id = :cid ORDER BY restaurant_id"),
                            {"cid": customer_id},
                        )
                    ).all()
                    return {
                        "restaurant_id": restaurant_id,
                        "is_favorite": is_fav,
                        "favorites": [str(r[0]) for r in rows],
                    }

        favs = self._favorites.setdefault(customer_id, set())
        if restaurant_id in favs:
            favs.remove(restaurant_id)
            is_fav = False
        else:
            favs.add(restaurant_id)
            is_fav = True
        return {"restaurant_id": restaurant_id, "is_favorite": is_fav, "favorites": sorted(favs)}


unified_commerce_service = UnifiedCommerceService()
