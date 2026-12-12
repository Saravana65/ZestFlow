from __future__ import annotations

import asyncio
import logging
import time
from typing import Any, Optional, Sequence

import httpx
from pydantic import BaseModel, Field

from core.geography import (
    from_osrm_geojson_line,
    from_osrm_lon_lat,
    haversine_km,
    to_osrm_lon_lat,
    validate_lat_lon,
)
from database.cache import SQLiteCacheManager

logger = logging.getLogger("zestflow.routing")


class RoutingProviderError(Exception):
    """Base error for OSRM routing failures."""


class UnreachableRouteError(RoutingProviderError):
    """Raised when OSRM reports no drivable route between coordinates."""


class InvalidRouteCoordinatesError(RoutingProviderError):
    """Raised when input coordinates are invalid for routing."""


class OSRMRouteResult(BaseModel):
    route_coords: list[list[float]] = Field(..., min_length=2)
    distance_meters: float = Field(..., ge=0.0)
    duration_seconds: float = Field(..., ge=0.0)
    segment_distances_m: list[float]
    segment_durations_s: list[float]
    road_names: list[str]
    waypoints: list[list[float]]
    snapped_pickup: list[float]
    snapped_dropoff: list[float]
    cache_status: str


class OSRMMatrixResult(BaseModel):
    durations_seconds: list[list[Optional[float]]]
    distances_meters: list[list[Optional[float]]]
    sources: list[list[float]]
    destinations: list[list[float]]
    cache_status: str


class OSRMRoutingProvider:
    """Asynchronous Open Source Routing Machine (OSRM) route and table client."""

    def __init__(
        self,
        cache: SQLiteCacheManager,
        base_url: str = "https://router.project-osrm.org",
        user_agent: str = "ZestFlow-Hackathon",
        timeout_seconds: float = 15.0,
        max_retries: int = 2,
        http_client: Optional[httpx.AsyncClient] = None,
    ) -> None:
        self.cache = cache
        self.base_url = base_url.rstrip("/")
        self.user_agent = user_agent
        self.timeout_seconds = timeout_seconds
        self.max_retries = max(0, max_retries)
        self._external_client = http_client is not None
        self._client: Optional[httpx.AsyncClient] = http_client

    def _get_client(self) -> httpx.AsyncClient:
        if self._client is None or self._client.is_closed:
            self._client = httpx.AsyncClient(
                timeout=self.timeout_seconds,
                headers={"User-Agent": self.user_agent},
            )
            self._external_client = False
        return self._client

    async def aclose(self) -> None:
        if self._client is not None and not self._external_client and not self._client.is_closed:
            await self._client.aclose()
            self._client = None

    def _format_coord_pairs(self, coords: Sequence[Sequence[float]]) -> tuple[list[list[float]], str]:
        if len(coords) < 2:
            raise InvalidRouteCoordinatesError("At least 2 [lat, lon] coordinates are required")
        validated_lat_lon: list[list[float]] = []
        osrm_parts: list[str] = []
        for coord in coords:
            try:
                lat, lon = validate_lat_lon(coord[0], coord[1])
                lon_osrm, lat_osrm = to_osrm_lon_lat([lat, lon])
            except (IndexError, TypeError, ValueError) as exc:
                raise InvalidRouteCoordinatesError(str(exc)) from exc
            validated_lat_lon.append([lat, lon])
            osrm_parts.append(f"{lon_osrm},{lat_osrm}")
        return validated_lat_lon, ";".join(osrm_parts)

    async def _http_get_json(self, url: str, params: dict[str, Any]) -> tuple[dict[str, Any], int, float]:
        client = self._get_client()
        last_exc: Optional[Exception] = None

        for attempt in range(self.max_retries + 1):
            start_ts = time.perf_counter()
            try:
                resp = await client.get(url, params=params)
                latency_ms = (time.perf_counter() - start_ts) * 1000.0
            except (httpx.TimeoutException, httpx.TransportError) as exc:
                last_exc = exc
                resp = None
                latency_ms = (time.perf_counter() - start_ts) * 1000.0

            if resp is not None:
                if resp.status_code == 200:
                    payload = resp.json()
                    if not isinstance(payload, dict):
                        raise RoutingProviderError("Unexpected OSRM JSON payload type")
                    return payload, resp.status_code, latency_ms

                if resp.status_code == 400:
                    try:
                        err_body = resp.json()
                        code = err_body.get("code", "InvalidQuery")
                        msg = err_body.get("message", "Invalid OSRM request")
                    except Exception:
                        code = "BadRequest"
                        msg = resp.text
                    if code == "NoRoute":
                        raise UnreachableRouteError(msg)
                    raise InvalidRouteCoordinatesError(f"OSRM HTTP 400 ({code}): {msg}")

                if resp.status_code == 429 or resp.status_code >= 500:
                    last_exc = RoutingProviderError(f"OSRM transient HTTP {resp.status_code}")
                else:
                    raise RoutingProviderError(f"OSRM returned HTTP {resp.status_code}")

            if attempt < self.max_retries:
                await asyncio.sleep(0.5 * (2**attempt))

        raise RoutingProviderError(
            f"OSRM request failed after {self.max_retries + 1} attempts: {last_exc}"
        )

    def _reconcile_segments(
        self,
        route_coords: list[list[float]],
        legs: list[dict[str, Any]],
        total_distance_m: float,
        total_duration_s: float,
    ) -> tuple[list[float], list[float], list[str]]:
        expected_segments = len(route_coords) - 1
        raw_distances: list[float] = []
        raw_durations: list[float] = []
        road_names: list[str] = []

        for leg in legs:
            ann = leg.get("annotation") or {}
            leg_dists = ann.get("distance")
            leg_durs = ann.get("duration")
            if isinstance(leg_dists, list) and isinstance(leg_durs, list):
                raw_distances.extend(float(d) for d in leg_dists)
                raw_durations.extend(float(t) for t in leg_durs)

            for step in leg.get("steps") or []:
                name = str(step.get("name", "")).strip()
                if name and (not road_names or road_names[-1] != name):
                    road_names.append(name)

        if len(raw_distances) == expected_segments and len(raw_durations) == expected_segments:
            return (
                [round(max(0.0, d), 2) for d in raw_distances],
                [round(max(0.0, t), 2) for t in raw_durations],
                road_names,
            )

        # Geometric reconciliation when OSRM omits annotations or geometry is 2-point
        geom_dists = [
            max(
                0.0,
                haversine_km(
                    route_coords[i][0],
                    route_coords[i][1],
                    route_coords[i + 1][0],
                    route_coords[i + 1][1],
                )
                * 1000.0,
            )
            for i in range(expected_segments)
        ]
        sum_geom = sum(geom_dists)
        if sum_geom > 0.0:
            seg_distances = [
                round((d / sum_geom) * total_distance_m, 2) if total_distance_m > 0 else round(d, 2)
                for d in geom_dists
            ]
            seg_durations = [
                round((d / sum_geom) * total_duration_s, 2) for d in geom_dists
            ]
        else:
            seg_distances = [0.0] * expected_segments
            seg_durations = [round(total_duration_s / expected_segments, 2)] * expected_segments

        return seg_distances, seg_durations, road_names

    def _parse_osrm_route_payload(
        self, payload: dict[str, Any], input_coords: list[list[float]], cache_status: str
    ) -> OSRMRouteResult:
        code = payload.get("code")
        if code == "NoRoute":
            raise UnreachableRouteError(payload.get("message", "No route found"))
        if code != "Ok":
            raise RoutingProviderError(f"OSRM error code: {code}")

        routes = payload.get("routes") or []
        if not routes:
            raise UnreachableRouteError("OSRM returned empty routes array")

        primary = routes[0]
        geometry = primary.get("geometry") or {}
        raw_line = geometry.get("coordinates")
        if not isinstance(raw_line, list) or len(raw_line) < 2:
            raise RoutingProviderError("OSRM route geometry missing or shorter than 2 points")

        route_coords = from_osrm_geojson_line(raw_line)
        distance_meters = float(primary.get("distance", 0.0))
        duration_seconds = float(primary.get("duration", 0.0))
        legs = primary.get("legs") or []

        segment_distances_m, segment_durations_s, road_names = self._reconcile_segments(
            route_coords, legs, distance_meters, duration_seconds
        )

        waypoints: list[list[float]] = []
        for wp in payload.get("waypoints") or []:
            loc = wp.get("location")
            if isinstance(loc, list) and len(loc) == 2:
                waypoints.append(from_osrm_lon_lat(loc))
        if len(waypoints) < 2:
            waypoints = [route_coords[0], route_coords[-1]]

        return OSRMRouteResult(
            route_coords=route_coords,
            distance_meters=round(distance_meters, 2),
            duration_seconds=round(duration_seconds, 2),
            segment_distances_m=segment_distances_m,
            segment_durations_s=segment_durations_s,
            road_names=road_names,
            waypoints=waypoints,
            snapped_pickup=waypoints[0],
            snapped_dropoff=waypoints[-1],
            cache_status=cache_status,
        )

    async def get_route(self, coords: Sequence[Sequence[float]]) -> OSRMRouteResult:
        """Fetch driving route geometry, distances, durations, and road names from OSRM."""
        validated_coords, osrm_coord_str = self._format_coord_pairs(coords)
        cache_key = f"route:v1:{osrm_coord_str}"

        cached = await self.cache.get_route(cache_key)
        if cached is not None:
            await self.cache.record_provider_request(
                provider_name="osrm",
                endpoint="/route/v1/driving",
                cache_key=cache_key,
                status_code=200,
                cache_status="HIT",
                latency_ms=0.0,
            )
            return OSRMRouteResult(**{**cached, "cache_status": "HIT"})

        async def _fetch_and_cache() -> OSRMRouteResult:
            recheck = await self.cache.get_route(cache_key)
            if recheck is not None:
                return OSRMRouteResult(**{**recheck, "cache_status": "HIT"})

            url = f"{self.base_url}/route/v1/driving/{osrm_coord_str}"
            params = {
                "geometries": "geojson",
                "overview": "full",
                "steps": "true",
                "annotations": "true",
            }
            try:
                payload, status_code, latency_ms = await self._http_get_json(url, params)
            except RoutingProviderError:
                await self.cache.record_provider_request(
                    provider_name="osrm",
                    endpoint="/route/v1/driving",
                    cache_key=cache_key,
                    status_code=None,
                    cache_status="ERROR",
                    latency_ms=0.0,
                )
                raise

            await self.cache.record_provider_request(
                provider_name="osrm",
                endpoint="/route/v1/driving",
                cache_key=cache_key,
                status_code=status_code,
                cache_status="MISS",
                latency_ms=latency_ms,
            )

            result = self._parse_osrm_route_payload(payload, validated_coords, cache_status="MISS")
            await self.cache.set_route(
                cache_key=cache_key,
                normalized_query=osrm_coord_str,
                payload=result.model_dump(),
                provider_name="osrm",
            )
            return result

        return await self.cache.coalesce(cache_key, _fetch_and_cache)

    async def get_table_matrix(
        self,
        sources: Sequence[Sequence[float]],
        destinations: Optional[Sequence[Sequence[float]]] = None,
    ) -> OSRMMatrixResult:
        """Fetch travel-time and distance matrix from the OSRM Table API."""
        if not sources:
            raise InvalidRouteCoordinatesError("At least 1 source coordinate is required")

        same_sets = destinations is None or list(destinations) == list(sources)
        dests = list(sources) if same_sets else list(destinations)
        if not dests:
            raise InvalidRouteCoordinatesError("At least 1 destination coordinate is required")

        all_coords: list[list[float]] = []
        osrm_parts: list[str] = []
        coord_input = list(sources) if same_sets else (list(sources) + dests)
        for pt in coord_input:
            try:
                lat, lon = validate_lat_lon(pt[0], pt[1])
                lon_o, lat_o = to_osrm_lon_lat([lat, lon])
            except (IndexError, TypeError, ValueError) as exc:
                raise InvalidRouteCoordinatesError(str(exc)) from exc
            all_coords.append([lat, lon])
            osrm_parts.append(f"{lon_o},{lat_o}")

        if same_sets:
            src_indices = ";".join(str(i) for i in range(len(sources)))
            dst_indices = src_indices
        else:
            src_indices = ";".join(str(i) for i in range(len(sources)))
            dst_indices = ";".join(str(len(sources) + i) for i in range(len(dests)))
        coord_str = ";".join(osrm_parts)
        cache_key = f"matrix:v1:{coord_str}|s={src_indices}|d={dst_indices}"

        cached = await self.cache.get_matrix(cache_key)
        if cached is not None:
            await self.cache.record_provider_request(
                provider_name="osrm_table",
                endpoint="/table/v1/driving",
                cache_key=cache_key,
                status_code=200,
                cache_status="HIT",
                latency_ms=0.0,
            )
            return OSRMMatrixResult(**{**cached, "cache_status": "HIT"})

        async def _fetch_and_cache() -> OSRMMatrixResult:
            url = f"{self.base_url}/table/v1/driving/{coord_str}"
            params = {
                "sources": src_indices,
                "destinations": dst_indices,
                "annotations": "duration,distance",
            }
            payload, status_code, latency_ms = await self._http_get_json(url, params)
            await self.cache.record_provider_request(
                provider_name="osrm_table",
                endpoint="/table/v1/driving",
                cache_key=cache_key,
                status_code=status_code,
                cache_status="MISS",
                latency_ms=latency_ms,
            )

            if payload.get("code") != "Ok":
                raise RoutingProviderError(f"OSRM table error: {payload.get('code')}")

            src_snapped = [
                from_osrm_lon_lat(s["location"]) for s in (payload.get("sources") or [])
            ] or all_coords[: len(sources)]
            dst_snapped = [
                from_osrm_lon_lat(d["location"]) for d in (payload.get("destinations") or [])
            ] or all_coords[len(sources) :]

            result = OSRMMatrixResult(
                durations_seconds=payload.get("durations") or [],
                distances_meters=payload.get("distances") or [],
                sources=src_snapped,
                destinations=dst_snapped,
                cache_status="MISS",
            )
            await self.cache.set_matrix(
                cache_key=cache_key,
                normalized_query=cache_key,
                payload=result.model_dump(),
                provider_name="osrm_table",
            )
            return result

        return await self.cache.coalesce(cache_key, _fetch_and_cache)
