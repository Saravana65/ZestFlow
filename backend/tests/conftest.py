from __future__ import annotations

import asyncio
import sys
from pathlib import Path

import httpx
import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import main as main_module  # noqa: E402
from core.ai_budget import AIBudgetConfig  # noqa: E402
from core.geography import haversine_km  # noqa: E402
from core.reviews import LivePulseConfig  # noqa: E402
from database.cache import SQLiteCacheManager  # noqa: E402
from database.review_repository import ReviewRepository  # noqa: E402
from database.scheduled_order_repository import ScheduledOrderRepository  # noqa: E402


def _mock_external_transport(request: httpx.Request) -> httpx.Response:
    url = str(request.url)
    if "nominatim" in url and "/search" in url:
        q = (request.url.params.get("q") or "").lower()
        if "cream stone" in q:
            return httpx.Response(
                200,
                json=[
                    {
                        "lat": "17.5080",
                        "lon": "78.6180",
                        "display_name": "Cream Stone, Sainikpuri, Hyderabad, Telangana, India",
                        "osm_type": "node",
                        "osm_id": 1002,
                        "importance": 0.72,
                    }
                ],
            )
        return httpx.Response(
            200,
            json=[
                {
                    "lat": "17.5165",
                    "lon": "78.6272",
                    "display_name": "Mehfil Biryani, Keesara, Hyderabad, Telangana, India",
                    "osm_type": "node",
                    "osm_id": 1001,
                    "importance": 0.81,
                }
            ],
        )

    if "/route/v1/driving/" in url:
        coords_part = url.split("/route/v1/driving/")[1].split("?")[0]
        pairs = coords_part.split(";")
        lon1, lat1 = [float(v) for v in pairs[0].split(",")]
        lon2, lat2 = [float(v) for v in pairs[-1].split(",")]
        mid_lon = round((lon1 + lon2) / 2.0, 6)
        mid_lat = round((lat1 + lat2) / 2.0, 6)
        line = [[lon1, lat1], [mid_lon, mid_lat], [lon2, lat2]]
        return httpx.Response(
            200,
            json={
                "code": "Ok",
                "waypoints": [
                    {"location": [lon1, lat1], "name": "Pickup Road"},
                    {"location": [lon2, lat2], "name": "Campus Gate Road"},
                ],
                "routes": [
                    {
                        "distance": 1200.0,
                        "duration": 180.0,
                        "geometry": {"type": "LineString", "coordinates": line},
                        "legs": [
                            {
                                "annotation": {
                                    "distance": [600.0, 600.0],
                                    "duration": [90.0, 90.0],
                                },
                                "steps": [
                                    {"name": "Pickup Road"},
                                    {"name": "Campus Gate Road"},
                                ],
                            }
                        ],
                    }
                ],
            },
        )

    if "/table/v1/driving/" in url:
        coords_part = url.split("/table/v1/driving/")[1].split("?")[0]
        pairs = [[float(v) for v in p.split(",")] for p in coords_part.split(";")]
        src_param = request.url.params.get("sources")
        dst_param = request.url.params.get("destinations")
        src_idxs = [int(i) for i in src_param.split(";")] if src_param else list(range(len(pairs)))
        dst_idxs = [int(i) for i in dst_param.split(";")] if dst_param else list(range(len(pairs)))

        durations: list[list[float]] = []
        distances: list[list[float]] = []
        for si in src_idxs:
            row_d: list[float] = []
            row_t: list[float] = []
            lon1, lat1 = pairs[si]
            for di in dst_idxs:
                lon2, lat2 = pairs[di]
                dist_m = round(haversine_km(lat1, lon1, lat2, lon2) * 1000.0, 2)
                dur_s = round(dist_m / (24.0 / 3.6), 2)
                row_d.append(dist_m)
                row_t.append(dur_s)
            distances.append(row_d)
            durations.append(row_t)

        return httpx.Response(
            200,
            json={
                "code": "Ok",
                "durations": durations,
                "distances": distances,
                "sources": [{"location": pairs[i]} for i in src_idxs],
                "destinations": [{"location": pairs[i]} for i in dst_idxs],
            },
        )

    return httpx.Response(404, json={"error": "Not mocked"})


@pytest.fixture(autouse=True)
def isolate_app_event_loop(monkeypatch):
    # TestClient and pytest-asyncio create distinct loops. Never reuse a lock
    # bound by contention or a routing connection from a closed test loop.
    for name in ("_db_lock", "_inflight_lock"):
        if hasattr(main_module.cache_manager, name):
            monkeypatch.setattr(main_module.cache_manager, name, asyncio.Lock())
    monkeypatch.setattr(main_module.routing_provider, "_client", None)


@pytest.fixture()
def client(tmp_path):
    db_file = tmp_path / "test_cache.db"
    reviews_db_file = tmp_path / "test_reviews.db"
    schedules_db_file = tmp_path / "test_schedules.db"
    test_cache = SQLiteCacheManager(db_path=db_file)
    test_reviews = ReviewRepository(db_path=reviews_db_file)
    test_schedules = ScheduledOrderRepository(db_path=schedules_db_file)
    mock_http = httpx.AsyncClient(transport=httpx.MockTransport(_mock_external_transport))

    orig_cache = main_module.cache_manager
    orig_geo_cache = main_module.geocoder.cache
    orig_route_cache = main_module.routing_provider.cache
    orig_food_cache = main_module.food_intelligence_agent.cache
    orig_sent_cache = main_module.sentiment_analyzer.cache
    orig_rev_cache = main_module.review_engine.cache
    orig_rev_repo = main_module.review_repository
    orig_eng_rev_repo = main_module.review_engine.repository
    orig_sim_rev_repo = main_module.engine.review_repository
    orig_sched_repo = main_module.schedule_repository
    orig_sim_sched_repo = main_module.engine.schedule_repository
    orig_tt_cache = main_module.tomtom_provider.cache
    orig_w_cache = main_module.weather_provider.cache
    orig_tt_enabled = main_module.tomtom_provider.budget_guard.enabled
    orig_w_enabled = main_module.weather_provider.enabled
    orig_rev_cfg = main_module.review_engine.config
    orig_budget_cfg = main_module.ai_budget_guard.config
    orig_geo_client = main_module.geocoder._client
    orig_geo_ext = main_module.geocoder._external_client
    orig_route_client = main_module.routing_provider._client
    orig_route_ext = main_module.routing_provider._external_client

    main_module.cache_manager = test_cache
    main_module.geocoder.cache = test_cache
    main_module.routing_provider.cache = test_cache
    main_module.food_intelligence_agent.cache = test_cache
    main_module.sentiment_analyzer.cache = test_cache
    main_module.review_engine.cache = test_cache
    main_module.tomtom_provider.cache = test_cache
    main_module.weather_provider.cache = test_cache
    main_module.tomtom_provider.budget_guard.enabled = False
    main_module.weather_provider.enabled = False
    main_module.review_repository = test_reviews
    main_module.review_engine.repository = test_reviews
    main_module.engine.review_repository = test_reviews
    main_module.schedule_repository = test_schedules
    main_module.engine.schedule_repository = test_schedules
    main_module.review_engine.config = LivePulseConfig(
        enabled=True,
        demo_mode=False,
        external_grounding_enabled=False,
    )
    main_module.ai_budget_guard.config = AIBudgetConfig(
        gemini_enabled=False,
        search_grounding_enabled=False,
        allow_paid_usage=False,
        model_id=orig_budget_cfg.model_id,
    )
    main_module.geocoder._client = mock_http
    main_module.geocoder._external_client = True
    main_module.routing_provider._client = mock_http
    main_module.routing_provider._external_client = True

    try:
        with TestClient(main_module.app) as test_client:
            reset_resp = test_client.post("/simulation/reset")
            assert reset_resp.status_code == 200
            start_resp = test_client.post("/simulation/start")
            assert start_resp.status_code == 200
            yield test_client
            test_client.post("/simulation/reset")
    finally:
        main_module.cache_manager = orig_cache
        main_module.geocoder.cache = orig_geo_cache
        main_module.routing_provider.cache = orig_route_cache
        main_module.food_intelligence_agent.cache = orig_food_cache
        main_module.sentiment_analyzer.cache = orig_sent_cache
        main_module.review_engine.cache = orig_rev_cache
        main_module.review_repository = orig_rev_repo
        main_module.review_engine.repository = orig_eng_rev_repo
        main_module.engine.review_repository = orig_sim_rev_repo
        main_module.schedule_repository = orig_sched_repo
        main_module.engine.schedule_repository = orig_sim_sched_repo
        main_module.tomtom_provider.cache = orig_tt_cache
        main_module.weather_provider.cache = orig_w_cache
        main_module.tomtom_provider.budget_guard.enabled = orig_tt_enabled
        main_module.weather_provider.enabled = orig_w_enabled
        main_module.review_engine.config = orig_rev_cfg
        main_module.ai_budget_guard.config = orig_budget_cfg
        main_module.geocoder._client = orig_geo_client
        main_module.geocoder._external_client = orig_geo_ext
        main_module.routing_provider._client = orig_route_client
        main_module.routing_provider._external_client = orig_route_ext
