from __future__ import annotations

import httpx
import pytest

from agents.routing_provider import (
    InvalidRouteCoordinatesError,
    OSRMRoutingProvider,
    RoutingProviderError,
    UnreachableRouteError,
)
from database.cache import SQLiteCacheManager


@pytest.mark.asyncio
async def test_osrm_route_extraction_and_table_matrix(tmp_path):
    cache = SQLiteCacheManager(db_path=tmp_path / "osrm.db")
    await cache.initialize()

    def handler(request: httpx.Request) -> httpx.Response:
        url = str(request.url)
        if "/route/v1/driving/" in url:
            assert "geometries=geojson" in url
            assert "overview=full" in url
            assert "steps=true" in url
            assert "annotations=true" in url
            # Input [17.5165, 78.6272] -> OSRM lon,lat 78.6272,17.5165
            assert "78.6272,17.5165;78.6338,17.523" in url
            return httpx.Response(
                200,
                json={
                    "code": "Ok",
                    "waypoints": [
                        {"location": [78.62721, 17.51651], "name": "Keesara Rd"},
                        {"location": [78.63379, 17.52299], "name": "Campus Rd"},
                    ],
                    "routes": [
                        {
                            "distance": 1450.5,
                            "duration": 210.0,
                            "geometry": {
                                "type": "LineString",
                                "coordinates": [
                                    [78.62721, 17.51651],
                                    [78.6305, 17.5198],
                                    [78.63379, 17.52299],
                                ],
                            },
                            "legs": [
                                {
                                    "annotation": {
                                        "distance": [720.0, 730.5],
                                        "duration": [100.0, 110.0],
                                    },
                                    "steps": [
                                        {"name": "Keesara Rd"},
                                        {"name": "Campus Rd"},
                                    ],
                                }
                            ],
                        }
                    ],
                },
            )

        if "/table/v1/driving/" in url:
            return httpx.Response(
                200,
                json={
                    "code": "Ok",
                    "durations": [[0.0, 210.0]],
                    "distances": [[0.0, 1450.5]],
                    "sources": [{"location": [78.62721, 17.51651]}],
                    "destinations": [
                        {"location": [78.62721, 17.51651]},
                        {"location": [78.63379, 17.52299]},
                    ],
                },
            )

        return httpx.Response(404)

    client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    provider = OSRMRoutingProvider(cache=cache, http_client=client)

    route = await provider.get_route([[17.5165, 78.6272], [17.5230, 78.6338]])
    assert route.cache_status == "MISS"
    assert route.route_coords[0] == [17.51651, 78.62721]
    assert route.route_coords[-1] == [17.52299, 78.63379]
    assert route.distance_meters == 1450.5
    assert route.duration_seconds == 210.0
    assert route.segment_distances_m == [720.0, 730.5]
    assert route.segment_durations_s == [100.0, 110.0]
    assert len(route.segment_distances_m) == len(route.route_coords) - 1
    assert route.road_names == ["Keesara Rd", "Campus Rd"]

    # Cache hit
    cached_route = await provider.get_route([[17.5165, 78.6272], [17.5230, 78.6338]])
    assert cached_route.cache_status == "HIT"

    # Matrix extraction
    matrix = await provider.get_table_matrix(
        sources=[[17.5165, 78.6272]],
        destinations=[[17.5165, 78.6272], [17.5230, 78.6338]],
    )
    assert matrix.durations_seconds == [[0.0, 210.0]]
    assert matrix.distances_meters == [[0.0, 1450.5]]
    assert matrix.sources == [[17.51651, 78.62721]]

    await client.aclose()
    await cache.close()


@pytest.mark.asyncio
async def test_osrm_error_handling_and_missing_annotations(tmp_path):
    cache = SQLiteCacheManager(db_path=tmp_path / "osrm_err.db")
    await cache.initialize()

    def handler(request: httpx.Request) -> httpx.Response:
        url = str(request.url)
        if "78.1" in url:
            return httpx.Response(400, json={"code": "NoRoute", "message": "Impossible"})
        if "78.2" in url:
            return httpx.Response(503, text="Service Unavailable")
        # Route without annotation arrays -> geometric reconciliation
        return httpx.Response(
            200,
            json={
                "code": "Ok",
                "routes": [
                    {
                        "distance": 1000.0,
                        "duration": 150.0,
                        "geometry": {
                            "type": "LineString",
                            "coordinates": [[78.62, 17.51], [78.63, 17.52]],
                        },
                        "legs": [],
                    }
                ],
            },
        )

    client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    provider = OSRMRoutingProvider(cache=cache, max_retries=1, http_client=client)

    with pytest.raises(InvalidRouteCoordinatesError):
        await provider.get_route([[95.0, 78.0], [17.5, 78.6]])

    with pytest.raises(UnreachableRouteError):
        await provider.get_route([[17.5, 78.1], [17.5, 78.6]])

    with pytest.raises(RoutingProviderError):
        await provider.get_route([[17.5, 78.2], [17.5, 78.6]])

    reconciled = await provider.get_route([[17.51, 78.62], [17.52, 78.63]])
    assert len(reconciled.segment_distances_m) == 1
    assert len(reconciled.segment_durations_s) == 1
    assert reconciled.segment_durations_s[0] == 150.0

    await client.aclose()
    await cache.close()
