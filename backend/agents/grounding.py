from __future__ import annotations

import asyncio
from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field

from agents.geocoding import GeocodingResult, NominatimGeocoder
from agents.routing_provider import OSRMRouteResult, OSRMRoutingProvider
from config import IST_TZ
from core.geography import haversine_km, validate_lat_lon
from sim.fixtures import build_interpolated_route, resolve_demo_fixture_route


class GroundedOrderResult(BaseModel):
    restaurant: str
    food_item: str
    location: str
    restaurant_geocoding: GeocodingResult
    drop_geocoding: GeocodingResult
    route: OSRMRouteResult
    restaurant_coords: list[float]
    drop_coords: list[float]
    route_coords: list[list[float]] = Field(..., min_length=2)
    distance_meters: float = Field(..., ge=0.0)
    duration_seconds: float = Field(..., ge=0.0)
    segment_distances_m: list[float]
    segment_durations_s: list[float]
    # Explicit simulation estimates (Gemini telemetry integration is deferred to Phase 3)
    estimated_kpt_mins: float = Field(..., ge=0.0)
    estimated_freshness_limit_mins: float = Field(..., gt=0.0)
    is_estimate: bool = True
    is_offline_demo: bool = False


def estimate_simulation_prep_and_freshness(food_item: str) -> tuple[float, float]:
    """
    Phase 2 configurable simulation estimate for KPT and freshness limit.
    Explicitly an estimate (NOT real kitchen telemetry or Gemini grounding).
    """
    item = food_item.strip().lower()
    if any(word in item for word in ("ice cream", "sundae", "gelato", "shake", "cold coffee")):
        return 4.0, 15.0
    if any(word in item for word in ("dosa", "shawarma", "burger", "fries", "noodles")):
        return 6.0, 25.0
    return 8.0, 30.0


class AutonomousGroundingAgent:
    """
    Coordinates Nominatim geocoding, OSRM road routing, coordinate standardization,
    and persistent SQLite caching for incoming orders.
    """

    def __init__(
        self,
        geocoder: NominatimGeocoder,
        routing_provider: OSRMRoutingProvider,
        offline_demo_mode: bool = False,
    ) -> None:
        self.geocoder = geocoder
        self.routing_provider = routing_provider
        self.offline_demo_mode = offline_demo_mode

    def _build_offline_demo_grounding(
        self,
        restaurant: str,
        food_item: str,
        location: str,
        restaurant_coords: Optional[list[float]],
        drop_coords: Optional[list[float]],
        explicit_route_coords: Optional[list[list[float]]],
    ) -> GroundedOrderResult:
        if explicit_route_coords is not None:
            route_coords = [list(validate_lat_lon(pt[0], pt[1])) for pt in explicit_route_coords]
            est_kpt, est_fresh = estimate_simulation_prep_and_freshness(food_item)
        elif restaurant_coords is not None and drop_coords is not None:
            r_lat, r_lon = validate_lat_lon(restaurant_coords[0], restaurant_coords[1])
            d_lat, d_lon = validate_lat_lon(drop_coords[0], drop_coords[1])
            route_coords = build_interpolated_route([r_lat, r_lon], [d_lat, d_lon], steps=4)
            est_kpt, est_fresh = estimate_simulation_prep_and_freshness(food_item)
        else:
            route_coords, est_kpt, est_fresh = resolve_demo_fixture_route(
                restaurant, location, food_item
            )

        seg_dists_m = [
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
            for i in range(len(route_coords) - 1)
        ]
        # 24 km/h = 6.667 m/s baseline speed in offline demo mode
        seg_durs_s = [round(dist_m / (24.0 / 3.6), 2) for dist_m in seg_dists_m]
        total_dist_m = round(sum(seg_dists_m), 2)
        total_dur_s = round(sum(seg_durs_s), 2)
        now_iso = datetime.now(IST_TZ).isoformat()

        rest_geo = GeocodingResult(
            location_name=restaurant,
            lat=route_coords[0][0],
            lon=route_coords[0][1],
            display_address=f"{restaurant} (Offline Demo Fixture)",
            osm_id=None,
            data_source="offline_demo_fixture",
            retrieved_at=now_iso,
            cache_status="BYPASS",
            attribution="Offline Simulation Fixture",
        )
        drop_geo = GeocodingResult(
            location_name=location,
            lat=route_coords[-1][0],
            lon=route_coords[-1][1],
            display_address=f"{location} (Offline Demo Fixture)",
            osm_id=None,
            data_source="offline_demo_fixture",
            retrieved_at=now_iso,
            cache_status="BYPASS",
            attribution="Offline Simulation Fixture",
        )
        route_res = OSRMRouteResult(
            route_coords=route_coords,
            distance_meters=total_dist_m,
            duration_seconds=total_dur_s,
            segment_distances_m=seg_dists_m,
            segment_durations_s=seg_durs_s,
            road_names=["Offline Demo Fixture Route"],
            waypoints=[route_coords[0], route_coords[-1]],
            snapped_pickup=route_coords[0],
            snapped_dropoff=route_coords[-1],
            cache_status="BYPASS",
        )
        return GroundedOrderResult(
            restaurant=restaurant,
            food_item=food_item,
            location=location,
            restaurant_geocoding=rest_geo,
            drop_geocoding=drop_geo,
            route=route_res,
            restaurant_coords=route_coords[0],
            drop_coords=route_coords[-1],
            route_coords=route_coords,
            distance_meters=total_dist_m,
            duration_seconds=total_dur_s,
            segment_distances_m=seg_dists_m,
            segment_durations_s=seg_durs_s,
            estimated_kpt_mins=est_kpt,
            estimated_freshness_limit_mins=est_fresh,
            is_estimate=True,
            is_offline_demo=True,
        )

    async def ground_order(
        self,
        restaurant: str,
        food_item: str,
        location: str,
        restaurant_coords: Optional[list[float]] = None,
        drop_coords: Optional[list[float]] = None,
        route_coords: Optional[list[list[float]]] = None,
    ) -> GroundedOrderResult:
        """
        Resolve restaurant & campus drop locations, fetch OSRM driving route,
        and return standardized [lat, lon] geometry and segment metrics.
        """
        if self.offline_demo_mode:
            return self._build_offline_demo_grounding(
                restaurant, food_item, location, restaurant_coords, drop_coords, route_coords
            )

        now_iso = datetime.now(IST_TZ).isoformat()
        if route_coords is not None:
            # Explicit route geometry provided by caller: validate & compute segment metrics
            validated = [list(validate_lat_lon(pt[0], pt[1])) for pt in route_coords]
            seg_dists_m = [
                round(
                    haversine_km(
                        validated[i][0],
                        validated[i][1],
                        validated[i + 1][0],
                        validated[i + 1][1],
                    )
                    * 1000.0,
                    2,
                )
                for i in range(len(validated) - 1)
            ]
            seg_durs_s = [round(dist_m / (24.0 / 3.6), 2) for dist_m in seg_dists_m]
            total_dist_m = round(sum(seg_dists_m), 2)
            total_dur_s = round(sum(seg_durs_s), 2)

            rest_geo = GeocodingResult(
                location_name=restaurant,
                lat=validated[0][0],
                lon=validated[0][1],
                display_address=restaurant,
                data_source="explicit_request",
                retrieved_at=now_iso,
                cache_status="BYPASS",
                attribution="Caller Provided Coordinates",
            )
            drop_geo = GeocodingResult(
                location_name=location,
                lat=validated[-1][0],
                lon=validated[-1][1],
                display_address=location,
                data_source="explicit_request",
                retrieved_at=now_iso,
                cache_status="BYPASS",
                attribution="Caller Provided Coordinates",
            )
            route_res = OSRMRouteResult(
                route_coords=validated,
                distance_meters=total_dist_m,
                duration_seconds=total_dur_s,
                segment_distances_m=seg_dists_m,
                segment_durations_s=seg_durs_s,
                road_names=[],
                waypoints=[validated[0], validated[-1]],
                snapped_pickup=validated[0],
                snapped_dropoff=validated[-1],
                cache_status="BYPASS",
            )
        else:
            if restaurant_coords is not None and drop_coords is not None:
                r_lat, r_lon = validate_lat_lon(restaurant_coords[0], restaurant_coords[1])
                d_lat, d_lon = validate_lat_lon(drop_coords[0], drop_coords[1])
                rest_geo = GeocodingResult(
                    location_name=restaurant,
                    lat=r_lat,
                    lon=r_lon,
                    display_address=restaurant,
                    data_source="explicit_request",
                    retrieved_at=now_iso,
                    cache_status="BYPASS",
                    attribution="Caller Provided Coordinates",
                )
                drop_geo = GeocodingResult(
                    location_name=location,
                    lat=d_lat,
                    lon=d_lon,
                    display_address=location,
                    data_source="explicit_request",
                    retrieved_at=now_iso,
                    cache_status="BYPASS",
                    attribution="Caller Provided Coordinates",
                )
            else:
                rest_geo, drop_geo = await asyncio.gather(
                    self.geocoder.geocode(restaurant, is_campus_destination=False),
                    self.geocoder.geocode(location, is_campus_destination=True),
                )

            route_res = await self.routing_provider.get_route(
                [[rest_geo.lat, rest_geo.lon], [drop_geo.lat, drop_geo.lon]]
            )

        est_kpt, est_fresh = estimate_simulation_prep_and_freshness(food_item)
        return GroundedOrderResult(
            restaurant=restaurant,
            food_item=food_item,
            location=location,
            restaurant_geocoding=rest_geo,
            drop_geocoding=drop_geo,
            route=route_res,
            restaurant_coords=route_res.snapped_pickup,
            drop_coords=route_res.snapped_dropoff,
            route_coords=route_res.route_coords,
            distance_meters=route_res.distance_meters,
            duration_seconds=route_res.duration_seconds,
            segment_distances_m=route_res.segment_distances_m,
            segment_durations_s=route_res.segment_durations_s,
            estimated_kpt_mins=est_kpt,
            estimated_freshness_limit_mins=est_fresh,
            is_estimate=True,
            is_offline_demo=False,
        )
