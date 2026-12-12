from __future__ import annotations

import asyncio
import logging
from contextlib import asynccontextmanager, suppress
from typing import Any, Optional

from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect, status
from fastapi.middleware.cors import CORSMiddleware

from agents.food_intelligence import FoodIntelligenceAgent
from agents.gemini_client import GeminiClientWrapper
from agents.geocoding import (
    AmbiguousLocationError,
    GeocodingProviderError,
    InvalidLocationInputError,
    LocationNotFoundError,
    NominatimGeocoder,
)
from agents.grounding import AutonomousGroundingAgent
from agents.review_grounding import ReviewGroundingAgent
from agents.routing_provider import (
    InvalidRouteCoordinatesError,
    OSRMRoutingProvider,
    RoutingProviderError,
    UnreachableRouteError,
)
from agents.web_grounding import WebGroundingAgent
from config import settings
from core.ai_budget import AIBudgetConfig, AIBudgetGuard
from core.prep_time import PrepTimeEstimator
from database.cache import SQLiteCacheManager
from models.responses import OrderState
from models.requests import (
    CreateOrderRequest,
    KitchenDelayRequest,
    SpawnPoolOrderRequest,
    TrafficChaosRequest,
)
from models.responses import (
    ChaosSuccessResponse,
    CreateOrderResponse,
    HealthResponse,
    SimulationControlResponse,
    SimulationSnapshot,
    SpawnPoolOrderResponse,
)
from sim.state_machine import (
    ConflictError,
    NotFoundError,
    SimulationEngine,
    ValidationDomainError,
)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("zestflow.api")


class ConnectionManager:
    """Manages active WebSocket simulation subscribers."""

    def __init__(self) -> None:
        self.active_connections: list[WebSocket] = []

    async def connect(self, websocket: WebSocket) -> None:
        await websocket.accept()
        self.active_connections.append(websocket)

    def disconnect(self, websocket: WebSocket) -> None:
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)

    async def broadcast(self, payload: dict[str, Any]) -> None:
        stale: list[WebSocket] = []
        for connection in list(self.active_connections):
            try:
                await connection.send_json(payload)
            except Exception:
                stale.append(connection)
        for conn in stale:
            self.disconnect(conn)


cache_manager = SQLiteCacheManager(
    db_path=settings.database_path,
    geocoding_ttl_seconds=settings.geocoding_cache_ttl_seconds,
    route_ttl_seconds=settings.route_cache_ttl_seconds,
    matrix_ttl_seconds=settings.matrix_cache_ttl_seconds,
    food_intelligence_ttl_seconds=settings.food_intelligence_cache_ttl_seconds,
)
geocoder = NominatimGeocoder(
    cache=cache_manager,
    base_url=settings.nominatim_url,
    user_agent=settings.nominatim_user_agent,
    contact_email=settings.nominatim_contact_email,
    rate_limit_seconds=settings.nominatim_rate_limit_seconds,
    timeout_seconds=settings.http_timeout_seconds,
    max_retries=settings.http_max_retries,
    campus_radius_km=settings.campus_delivery_radius_km,
)
routing_provider = OSRMRoutingProvider(
    cache=cache_manager,
    base_url=settings.osrm_url,
    user_agent=settings.nominatim_user_agent,
    timeout_seconds=settings.http_timeout_seconds,
    max_retries=settings.http_max_retries,
)
ai_budget_guard = AIBudgetGuard(
    AIBudgetConfig(
        gemini_enabled=settings.gemini_enabled,
        search_grounding_enabled=settings.gemini_search_grounding_enabled,
        allow_paid_usage=settings.ai_allow_paid_usage,
        model_id=settings.gemini_model,
        max_requests_per_minute=settings.ai_max_requests_per_minute,
        max_requests_per_day=settings.ai_max_requests_per_day,
        max_output_tokens=settings.gemini_max_output_tokens,
        max_concurrent_requests=settings.ai_max_concurrent_requests,
    )
)
gemini_client = GeminiClientWrapper(
    api_key=settings.gemini_api_key,
    model_id=settings.gemini_model,
    budget_guard=ai_budget_guard,
    timeout_seconds=settings.gemini_timeout_seconds,
    max_retries=settings.gemini_max_retries,
    max_output_tokens=settings.gemini_max_output_tokens,
)
web_grounding_agent = WebGroundingAgent(gemini_client=gemini_client)
food_intelligence_agent = FoodIntelligenceAgent(
    gemini_client=gemini_client,
    web_grounding_agent=web_grounding_agent,
    cache=cache_manager,
    fallback_enabled=settings.ai_fallback_enabled,
)
review_grounding_agent = ReviewGroundingAgent(gemini_client=gemini_client)
prep_time_estimator = PrepTimeEstimator()
grounding_agent = AutonomousGroundingAgent(
    geocoder=geocoder,
    routing_provider=routing_provider,
    offline_demo_mode=settings.offline_demo_mode,
    food_intelligence_agent=food_intelligence_agent,
    prep_time_estimator=prep_time_estimator,
)
engine = SimulationEngine(
    time_scale=settings.sim_time_scale,
    demo_mode=settings.offline_demo_mode,
    timezone=settings.timezone,
    gbfs_order_threshold=settings.gbfs_order_threshold,
    upper_bound_speed_kmh=settings.upper_bound_speed_kmh,
    routing_provider=routing_provider,
)
manager = ConnectionManager()
_simulation_task: Optional[asyncio.Task[None]] = None


async def simulation_loop() -> None:
    """Single background loop advancing simulation every tick interval when running."""
    while True:
        await asyncio.sleep(settings.sim_tick_interval_seconds)
        if engine.running:
            await engine.step(real_dt_seconds=settings.sim_tick_interval_seconds)
            await manager.broadcast(engine.get_snapshot())


def _ensure_single_simulation_task() -> asyncio.Task[None]:
    global _simulation_task
    if _simulation_task is None or _simulation_task.done():
        _simulation_task = asyncio.create_task(simulation_loop())
    return _simulation_task


@asynccontextmanager
async def lifespan(_: FastAPI):
    await cache_manager.initialize()
    task = _ensure_single_simulation_task()
    try:
        yield
    finally:
        if not task.done():
            task.cancel()
            with suppress(asyncio.CancelledError):
                await task
        await gemini_client.aclose()
        await geocoder.aclose()
        await routing_provider.aclose()
        await cache_manager.close()


app = FastAPI(
    title="ZestFlow Simulation API",
    version="2.0.0",
    description="Phase 2 FastAPI + WebSocket simulator with Nominatim geocoding, OSRM routing, and aiosqlite caching.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.frontend_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)


async def _ground_and_create_order(
    payload: CreateOrderRequest | SpawnPoolOrderRequest,
) -> dict[str, Any]:
    try:
        active_kitchen_orders = sum(
            1
            for o in list(engine.orders.values())
            if o.restaurant.strip().lower() == payload.restaurant.strip().lower()
            and o.state == OrderState.KOT_FIRED_PREPARING
        )
        grounded = await grounding_agent.ground_order(
            restaurant=payload.restaurant,
            food_item=payload.food_item,
            location=payload.location,
            restaurant_coords=payload.restaurant_coords,
            drop_coords=payload.drop_coords,
            route_coords=payload.route_coords,
            target_time=(payload.target_time.isoformat() if payload.target_time else None),
            active_kitchen_orders=active_kitchen_orders,
            sim_hour_ist=engine.sim_clock.hour,
        )
        freshness = (
            payload.freshness_limit_mins
            if payload.freshness_limit_mins is not None
            else grounded.estimated_freshness_limit_mins
        )
        kpt = (
            payload.kpt_mins
            if payload.kpt_mins is not None
            else grounded.estimated_kpt_mins
        )
        order = await engine.create_order(
            restaurant=payload.restaurant,
            food_item=payload.food_item,
            location=payload.location,
            target_time=payload.target_time,
            route_coords=grounded.route_coords,
            segment_distances_m=grounded.segment_distances_m,
            segment_durations_s=grounded.segment_durations_s,
            kpt_mins=kpt,
            freshness_limit_mins=freshness,
            food_intelligence=grounded.food_intelligence,
            prep_time_estimate=grounded.prep_time_estimate,
        )
    except AmbiguousLocationError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail={"message": str(exc), "candidates": exc.candidates},
        ) from exc
    except (
        InvalidLocationInputError,
        InvalidRouteCoordinatesError,
        ValidationDomainError,
    ) as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail=str(exc)
        ) from exc
    except (LocationNotFoundError, UnreachableRouteError) as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)
        ) from exc
    except (GeocodingProviderError, RoutingProviderError) as exc:
        logger.warning("External map provider failure: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)
        ) from exc

    await manager.broadcast(engine.get_snapshot())
    return order


@app.get("/health", response_model=HealthResponse)
async def health() -> dict[str, Any]:
    snapshot = engine.get_snapshot()
    return {
        "status": "ok",
        "running": engine.running,
        "demo_mode": engine.demo_mode,
        "sim_time": snapshot["sim_time"],
        "active_algorithm": snapshot["active_algorithm"],
        "active_orders": sum(
            1 for order in snapshot["orders"] if order["state"] != "DELIVERED"
        ),
        "riders": len(snapshot["riders"]),
    }


@app.get("/simulation/state", response_model=SimulationSnapshot)
async def get_simulation_state() -> dict[str, Any]:
    return engine.get_snapshot()


@app.post("/simulation/start", response_model=SimulationControlResponse)
async def start_simulation() -> dict[str, Any]:
    _ensure_single_simulation_task()
    return await engine.start()


@app.post("/simulation/pause", response_model=SimulationControlResponse)
async def pause_simulation() -> dict[str, Any]:
    return await engine.pause()


@app.post("/simulation/reset", response_model=SimulationControlResponse)
async def reset_simulation() -> dict[str, Any]:
    _ensure_single_simulation_task()
    result = await engine.reset()
    await manager.broadcast(engine.get_snapshot())
    return result


@app.post(
    "/orders/create",
    response_model=CreateOrderResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_order(payload: CreateOrderRequest) -> dict[str, Any]:
    order = await _ground_and_create_order(payload)
    return {
        "success": True,
        "order_id": order["order_id"],
        "state": order["state"],
    }


@app.post("/chaos/traffic", response_model=ChaosSuccessResponse)
async def chaos_traffic(payload: TrafficChaosRequest) -> dict[str, Any]:
    try:
        result = await engine.inject_traffic_jam(
            rider_id=payload.rider_id,
            route_version=payload.route_version,
            segment_index=payload.segment_index,
            traffic_multiplier=payload.traffic_multiplier,
        )
    except NotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ConflictError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    except ValidationDomainError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail=str(exc)
        ) from exc

    await manager.broadcast(engine.get_snapshot())
    return result


@app.post("/chaos/kitchen-delay", response_model=ChaosSuccessResponse)
async def chaos_kitchen_delay(payload: KitchenDelayRequest) -> dict[str, Any]:
    try:
        result = await engine.inject_kitchen_delay(
            order_id=payload.order_id,
            delay_minutes=payload.delay_minutes,
        )
    except NotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ConflictError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc

    await manager.broadcast(engine.get_snapshot())
    return result


@app.post("/chaos/spawn-pool-order", response_model=SpawnPoolOrderResponse)
async def chaos_spawn_pool_order(payload: SpawnPoolOrderRequest) -> dict[str, Any]:
    order = await _ground_and_create_order(payload)
    return {
        "success": True,
        "order_id": order["order_id"],
        "state": order["state"],
        "rider_id": order["rider_id"],
        "is_pooled": order["is_pooled"],
    }


@app.websocket("/ws/simulation")
async def websocket_simulation(websocket: WebSocket) -> None:
    await manager.connect(websocket)
    try:
        await websocket.send_json(engine.get_snapshot())
        while True:
            message = await websocket.receive_text()
            if message.strip().upper() == "RESET":
                await engine.reset()
                await manager.broadcast(engine.get_snapshot())
    except WebSocketDisconnect:
        manager.disconnect(websocket)
    except Exception:
        manager.disconnect(websocket)
