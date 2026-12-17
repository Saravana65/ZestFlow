from __future__ import annotations

import asyncio
import logging
import time
from datetime import datetime
from typing import Any, Optional

import httpx
from pydantic import BaseModel, Field

from config import IST_TZ
from core.geography import (
    CAMPUS_CENTER,
    DEFAULT_CAMPUS_RADIUS_KM,
    haversine_km,
    identify_campus_gate,
    validate_lat_lon,
)
from database.cache import SQLiteCacheManager

logger = logging.getLogger("zestflow.geocoding")


class GeocodingError(Exception):
    """Base error for geocoding failures."""


class InvalidLocationInputError(GeocodingError):
    """Raised when a location query is empty or syntactically invalid."""


class LocationNotFoundError(GeocodingError):
    """Raised when a location cannot be resolved by Nominatim."""


class AmbiguousLocationError(GeocodingError):
    """Raised when multiple distinct candidate locations cannot be disambiguated."""

    def __init__(self, message: str, candidates: list[dict[str, Any]]) -> None:
        super().__init__(message)
        self.candidates = candidates


class GeocodingProviderError(GeocodingError):
    """Raised when the Nominatim provider is unreachable, rate-limited, or misconfigured."""


class GeocodingResult(BaseModel):
    location_name: str
    lat: float = Field(..., ge=-90.0, le=90.0)
    lon: float = Field(..., ge=-180.0, le=180.0)
    display_address: str
    osm_id: Optional[str] = None
    data_source: str
    retrieved_at: str
    cache_status: str
    attribution: str = "© OpenStreetMap contributors"


class NominatimGeocoder:
    """Policy-compliant asynchronous OpenStreetMap Nominatim geocoding client."""

    def __init__(
        self,
        cache: SQLiteCacheManager,
        base_url: str = "https://nominatim.openstreetmap.org",
        user_agent: str = "ZestFlow-Hackathon",
        contact_email: str = "",
        rate_limit_seconds: float = 1.0,
        timeout_seconds: float = 15.0,
        max_retries: int = 2,
        city_bias: str = "Hyderabad, Telangana, India",
        campus_center: list[float] = CAMPUS_CENTER,
        campus_radius_km: float = DEFAULT_CAMPUS_RADIUS_KM,
        http_client: Optional[httpx.AsyncClient] = None,
    ) -> None:
        self.cache = cache
        self.base_url = base_url.rstrip("/")
        self.user_agent = user_agent.strip()
        self.contact_email = contact_email.strip()
        self.rate_limit_seconds = max(1.0, float(rate_limit_seconds))
        self.timeout_seconds = timeout_seconds
        self.max_retries = max(0, max_retries)
        self.city_bias = city_bias
        self.campus_center = list(campus_center)
        self.campus_radius_km = campus_radius_km
        self._external_client = http_client is not None
        self._client: Optional[httpx.AsyncClient] = http_client
        self._rate_lock = asyncio.Lock()
        self._last_request_monotonic: float = 0.0
        self.external_request_count: int = 0

    def _get_client(self) -> httpx.AsyncClient:
        if self._client is None or self._client.is_closed:
            headers = {"User-Agent": self._build_user_agent()}
            self._client = httpx.AsyncClient(
                timeout=self.timeout_seconds,
                headers=headers,
            )
            self._external_client = False
        return self._client

    def _build_user_agent(self) -> str:
        if not self.user_agent:
            raise GeocodingProviderError(
                "NOMINATIM_USER_AGENT must be configured before making live Nominatim requests"
            )
        if self.contact_email:
            return f"{self.user_agent} ({self.contact_email})"
        return self.user_agent

    async def aclose(self) -> None:
        if self._client is not None and not self._external_client and not self._client.is_closed:
            await self._client.aclose()
            self._client = None

    def _normalize_query(self, query: str) -> str:
        return " ".join(query.strip().lower().split())

    def _build_search_query(self, query: str, restrict_to_india: bool) -> str:
        norm = query.strip()
        lower = norm.lower()
        if not self.city_bias:
            return norm
        if any(
            region in lower
            for region in ("hyderabad", "telangana", "keesara", "secunderabad", "medchal")
        ):
            if restrict_to_india and "india" not in lower:
                return f"{norm}, India"
            return norm
        if restrict_to_india and "india" not in lower:
            return f"{norm}, {self.city_bias}"
        return f"{norm}, {self.city_bias}"

    def _strip_food_suffix(self, query: str) -> Optional[str]:
        tokens = query.strip().split()
        generic_suffixes = {
            "biryani",
            "restaurant",
            "restaurants",
            "cafe",
            "kitchen",
            "bakery",
            "hotel",
        }
        if len(tokens) >= 2 and tokens[-1].lower() in generic_suffixes:
            return " ".join(tokens[:-1])
        return None

    async def _rate_limited_get(self, params: dict[str, Any]) -> tuple[list[dict[str, Any]], int, float]:
        self._build_user_agent()
        client = self._get_client()
        headers = {"User-Agent": self._build_user_agent()}
        url = f"{self.base_url}/search"

        last_exc: Optional[Exception] = None
        for attempt in range(self.max_retries + 1):
            async with self._rate_lock:
                if self._last_request_monotonic > 0.0:
                    elapsed = time.monotonic() - self._last_request_monotonic
                    if elapsed < self.rate_limit_seconds:
                        await asyncio.sleep(self.rate_limit_seconds - elapsed)

                start_ts = time.perf_counter()
                try:
                    self._last_request_monotonic = time.monotonic()
                    self.external_request_count += 1
                    resp = await client.get(url, params=params, headers=headers)
                    latency_ms = (time.perf_counter() - start_ts) * 1000.0
                except (httpx.TimeoutException, httpx.TransportError) as exc:
                    last_exc = exc
                    resp = None
                    latency_ms = (time.perf_counter() - start_ts) * 1000.0

            if resp is not None:
                if resp.status_code == 200:
                    data = resp.json()
                    if not isinstance(data, list):
                        raise GeocodingProviderError("Unexpected Nominatim response format")
                    return data, resp.status_code, latency_ms

                if resp.status_code in (400, 403, 404):
                    raise GeocodingProviderError(
                        f"Nominatim rejected request with HTTP {resp.status_code}"
                    )

                if resp.status_code == 429 or resp.status_code >= 500:
                    last_exc = GeocodingProviderError(
                        f"Nominatim transient HTTP {resp.status_code}"
                    )
                else:
                    raise GeocodingProviderError(
                        f"Nominatim returned HTTP {resp.status_code}"
                    )

            if attempt < self.max_retries:
                backoff = 0.5 * (2**attempt)
                await asyncio.sleep(backoff)

        raise GeocodingProviderError(
            f"Nominatim request failed after {self.max_retries + 1} attempts: {last_exc}"
        )

    def _score_candidate(
        self,
        candidate: dict[str, Any],
        query_tokens: list[str],
        use_campus_bias: bool,
    ) -> tuple[float, float, float, str, Optional[str]]:
        lat, lon = validate_lat_lon(float(candidate["lat"]), float(candidate["lon"]))
        display_name = str(candidate.get("display_name", "")).strip()
        display_lower = display_name.lower()
        importance = float(candidate.get("importance", 0.3) or 0.3)

        token_hits = sum(1 for tok in query_tokens if tok in display_lower)
        token_score = (token_hits / max(1, len(query_tokens))) * 0.45

        city_score = 0.20 if ("hyderabad" in display_lower or "telangana" in display_lower) else 0.0

        dist_km = haversine_km(lat, lon, self.campus_center[0], self.campus_center[1])
        campus_score = 0.0
        if use_campus_bias:
            campus_score = max(0.0, 0.35 * (1.0 - min(dist_km, 35.0) / 35.0))

        total_score = token_score + city_score + campus_score + min(importance, 1.0) * 0.20

        osm_type = candidate.get("osm_type")
        osm_num = candidate.get("osm_id")
        osm_id = f"{osm_type}/{osm_num}" if (osm_type and osm_num) else None

        return total_score, lat, lon, display_name, osm_id

    def _select_best_candidate(
        self,
        query: str,
        candidates: list[dict[str, Any]],
        use_campus_bias: bool,
    ) -> tuple[float, float, str, Optional[str]]:
        if not candidates:
            raise LocationNotFoundError(f"No matching location found for '{query}'")

        query_tokens = [tok for tok in self._normalize_query(query).split() if len(tok) > 2]
        scored: list[tuple[float, float, float, str, Optional[str]]] = []
        for cand in candidates:
            try:
                scored.append(self._score_candidate(cand, query_tokens, use_campus_bias))
            except (KeyError, TypeError, ValueError):
                continue

        if not scored:
            raise LocationNotFoundError(
                f"Nominatim returned invalid coordinates for '{query}'"
            )

        scored.sort(key=lambda item: item[0], reverse=True)
        best = scored[0]

        if len(scored) >= 2:
            second = scored[1]
            separation_km = haversine_km(best[1], best[2], second[1], second[2])
            score_gap = best[0] - second[0]
            if separation_km > 5.0 and score_gap < 0.05:
                raise AmbiguousLocationError(
                    f"Ambiguous location '{query}': multiple distant candidates found",
                    candidates=[
                        {
                            "display_address": item[3],
                            "lat": item[1],
                            "lon": item[2],
                            "osm_id": item[4],
                        }
                        for item in scored[:3]
                    ],
                )

        return best[1], best[2], best[3], best[4]

    async def geocode(
        self,
        query: str,
        is_campus_destination: bool = False,
        restrict_to_india: bool = True,
        use_campus_bias: bool = True,
    ) -> GeocodingResult:
        """
        Resolve a restaurant, branch, campus gate, or address into validated [lat, lon].
        """
        if not isinstance(query, str) or not query.strip():
            raise InvalidLocationInputError("Location query must be a non-empty string")

        cleaned_query = " ".join(query.strip().split())

        if is_campus_destination:
            gate = identify_campus_gate(cleaned_query)
            if gate is not None:
                return GeocodingResult(
                    location_name=gate.canonical_name,
                    lat=gate.lat,
                    lon=gate.lon,
                    display_address=gate.display_address,
                    osm_id=None,
                    data_source="campus_gate_registry",
                    retrieved_at=datetime.now(IST_TZ).isoformat(),
                    cache_status="BYPASS",
                    attribution="Campus Gate Registry",
                )

        norm_key = (
            f"v1:in={int(restrict_to_india)}:bias={int(use_campus_bias)}:"
            f"{self._normalize_query(cleaned_query)}"
        )

        cached = await self.cache.get_geocoding(norm_key)
        if cached is not None:
            lat, lon = validate_lat_lon(cached["lat"], cached["lon"])
            await self.cache.record_provider_request(
                provider_name="nominatim",
                endpoint="/search",
                cache_key=norm_key,
                status_code=200,
                cache_status="HIT",
                latency_ms=0.0,
            )
            return GeocodingResult(
                location_name=cached.get("location_name", cleaned_query),
                lat=lat,
                lon=lon,
                display_address=cached["display_address"],
                osm_id=cached.get("osm_id"),
                data_source=cached.get("data_source", "nominatim"),
                retrieved_at=cached["retrieved_at"],
                cache_status="HIT",
            )

        async def _fetch_and_cache() -> GeocodingResult:
            # Re-check cache inside coalesced owner
            recheck = await self.cache.get_geocoding(norm_key)
            if recheck is not None:
                lat, lon = validate_lat_lon(recheck["lat"], recheck["lon"])
                return GeocodingResult(
                    location_name=recheck.get("location_name", cleaned_query),
                    lat=lat,
                    lon=lon,
                    display_address=recheck["display_address"],
                    osm_id=recheck.get("osm_id"),
                    data_source=recheck.get("data_source", "nominatim"),
                    retrieved_at=recheck["retrieved_at"],
                    cache_status="HIT",
                )

            search_q = self._build_search_query(cleaned_query, restrict_to_india)
            params: dict[str, Any] = {
                "q": search_q,
                "format": "jsonv2",
                "addressdetails": 1,
                "limit": 5,
            }
            if restrict_to_india:
                params["countrycodes"] = "in"
            if self.contact_email:
                params["email"] = self.contact_email
            if use_campus_bias:
                c_lat, c_lon = self.campus_center
                params["viewbox"] = (
                    f"{c_lon - 0.35},{c_lat + 0.35},{c_lon + 0.35},{c_lat - 0.35}"
                )
                params["bounded"] = 0

            try:
                raw_results, status_code, latency_ms = await self._rate_limited_get(params)
                if not raw_results:
                    relaxed = self._strip_food_suffix(cleaned_query)
                    if relaxed:
                        relaxed_params = dict(params)
                        relaxed_params["q"] = self._build_search_query(
                            relaxed, restrict_to_india
                        )
                        raw_results, status_code, latency_ms = await self._rate_limited_get(
                            relaxed_params
                        )
            except GeocodingProviderError:
                await self.cache.record_provider_request(
                    provider_name="nominatim",
                    endpoint="/search",
                    cache_key=norm_key,
                    status_code=None,
                    cache_status="ERROR",
                    latency_ms=0.0,
                )
                raise

            await self.cache.record_provider_request(
                provider_name="nominatim",
                endpoint="/search",
                cache_key=norm_key,
                status_code=status_code,
                cache_status="MISS",
                latency_ms=latency_ms,
            )

            lat, lon, display_address, osm_id = self._select_best_candidate(
                cleaned_query, raw_results, use_campus_bias=use_campus_bias
            )
            retrieved_at = datetime.now(IST_TZ).isoformat()
            payload = {
                "location_name": cleaned_query,
                "lat": lat,
                "lon": lon,
                "display_address": display_address,
                "osm_id": osm_id,
                "data_source": "nominatim",
                "retrieved_at": retrieved_at,
            }
            await self.cache.set_geocoding(
                cache_key=norm_key,
                normalized_query=self._normalize_query(cleaned_query),
                payload=payload,
                provider_name="nominatim",
            )
            return GeocodingResult(
                location_name=cleaned_query,
                lat=lat,
                lon=lon,
                display_address=display_address,
                osm_id=osm_id,
                data_source="nominatim",
                retrieved_at=retrieved_at,
                cache_status="MISS",
            )

        return await self.cache.coalesce(f"geocode:{norm_key}", _fetch_and_cache)
