from __future__ import annotations

import asyncio
import hmac
import logging
import time
from contextlib import asynccontextmanager, suppress
from datetime import datetime
from typing import Any, Optional

from fastapi import FastAPI, Header, HTTPException, Query, Request, Response, WebSocket, WebSocketDisconnect, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel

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
from agents.traffic_provider import TomTomTrafficProvider, TrafficAPIBudgetGuard
from agents.weather_provider import OpenMeteoWeatherProvider
from agents.web_grounding import WebGroundingAgent
from config import settings
from services.websocket_manager import ConnectionManager
from core.ai_budget import AIBudgetConfig, AIBudgetGuard
from core.catalogue import catalogue_service
from core.clustering import ClusteringConfig, ClusterOrderPoint, find_geographic_pool_candidates
from core.environment_manager import EnvironmentManager
from core.food_profile import build_rule_based_food_intelligence
from core.prep_time import PrepTimeEstimator
from core.rerouting import ReroutingConfig
from core.review_integrity import (
    ReviewAuthorizationError,
    ReviewIntegrityGuard,
    ReviewRateLimitError,
    ReviewValidationError,
)
from core.reviews import (
    LivePulseConfig,
    LivePulseReviewEngine,
    build_restaurant_branch_id,
    build_review_summary_from_records,
    normalize_restaurant_slug,
    to_public_review_item,
)
from core.sentiment import AspectSentimentAnalyzer
from core.timely_ordering import TimelyOrderingConfig
from core.traffic_engine import TrafficCongestionEngine
from core.traffic_mapping import TrafficRouteMapper
from core.weather_engine import WeatherAdjustmentConfig, WeatherIntelligenceEngine
from database.cache import SQLiteCacheManager
from database.pg_engine import PostgresEngineManager
from database.pg_repositories import (
    PostgresCacheManager,
    PostgresReviewRepository,
    PostgresScheduledOrderRepository,
)
from database.postgres_config import load_database_settings
from database.review_repository import (
    DuplicateExternalReviewError,
    DuplicateOrderReviewError,
    ReviewRepository,
)
from database.scheduled_order_repository import ScheduledOrderRepository
from models.catalogue import (
    CampusLocationsResponse,
    CategoriesListResponse,
    DietaryType,
    EligiblePoolingOpportunity,
    EligiblePoolingResponse,
    OrderDetailView,
    OrderListResponse,
    RestaurantDetailResponse,
    RestaurantMenuResponse,
    RestaurantPulseResponse,
    RestaurantSummary,
    RestaurantsListResponse,
    SearchResponse,
)
from models.environment import (
    EnvironmentStatusResponse,
    TrafficEndpointResponse,
    WeatherEndpointResponse,
)
from models.responses import CancelOrderResponse, OrderState, RiderState
from models.reviews import (
    CreateOrderReviewRequest,
    CreateOrderReviewResponse,
    OrderReviewEligibilityResponse,
    PulseEndpointResponse,
    RestaurantReviewsResponse,
    ReviewListResponse,
    ReviewScope,
    ReviewSentimentFilter,
    ReviewSortOption,
    ReviewSummaryResponse,
    SubmitReviewRequest,
    SubmitReviewResponse,
)
from models.scheduling import (
    CancelScheduledOrderRequest,
    KitchenCapacityResponse,
    RescheduleOrderRequest,
    ScheduleActionResponse,
    ScheduledOrderDetailResponse,
    ScheduleEstimateRequest,
    ScheduleEstimateResponse,
    SlotsResponse,
)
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
    CapacityConflictError,
    ConflictError,
    NotFoundError,
    SimulationEngine,
    ValidationDomainError,
)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("zestflow.api")


db_settings = load_database_settings()
pg_engine_manager: Optional[PostgresEngineManager] = (
    PostgresEngineManager(db_settings) if db_settings.is_postgres else None
)

if pg_engine_manager is not None:
    cache_manager: Any = PostgresCacheManager(
        pg_engine_manager,
        geocoding_ttl_seconds=settings.geocoding_cache_ttl_seconds,
        route_ttl_seconds=settings.route_cache_ttl_seconds,
        matrix_ttl_seconds=settings.matrix_cache_ttl_seconds,
        food_intelligence_ttl_seconds=settings.food_intelligence_cache_ttl_seconds,
        review_ttl_seconds=settings.review_cache_ttl_seconds,
    )
    review_repository: Any = PostgresReviewRepository(pg_engine_manager)
    schedule_repository: Any = PostgresScheduledOrderRepository(pg_engine_manager)
else:
    cache_manager = SQLiteCacheManager(
        db_path=settings.database_path,
        geocoding_ttl_seconds=settings.geocoding_cache_ttl_seconds,
        route_ttl_seconds=settings.route_cache_ttl_seconds,
        matrix_ttl_seconds=settings.matrix_cache_ttl_seconds,
        food_intelligence_ttl_seconds=settings.food_intelligence_cache_ttl_seconds,
        review_ttl_seconds=settings.review_cache_ttl_seconds,
    )
    review_repository = ReviewRepository(
        db_path=settings.database_path.with_name("zestflow_reviews.db")
    )
    schedule_repository = ScheduledOrderRepository(
        db_path=settings.database_path.with_name("zestflow_schedules.db")
    )
review_integrity = ReviewIntegrityGuard(
    max_text_length=settings.review_max_text_length,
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
sentiment_analyzer = AspectSentimentAnalyzer(
    gemini_client=gemini_client,
    cache=cache_manager,
    ai_sentiment_enabled=settings.review_ai_sentiment_enabled,
)
review_engine = LivePulseReviewEngine(
    repository=review_repository,
    sentiment_analyzer=sentiment_analyzer,
    integrity_guard=review_integrity,
    cache=cache_manager,
    review_grounding_agent=review_grounding_agent,
    config=LivePulseConfig(
        enabled=settings.live_pulse_enabled,
        window_hours=settings.live_pulse_window_hours,
        half_life_hours=settings.live_pulse_half_life_hours,
        min_confidence_sample_size=settings.review_min_confidence_sample_size,
        max_tags=settings.review_max_tags,
        demo_mode=(settings.review_demo_mode or settings.offline_demo_mode),
        external_grounding_enabled=settings.review_external_grounding_enabled,
        cache_ttl_seconds=settings.review_cache_ttl_seconds,
    ),
)
prep_time_estimator = PrepTimeEstimator()
traffic_budget_guard = TrafficAPIBudgetGuard(
    enabled=settings.tomtom_enabled,
    incidents_enabled=settings.tomtom_incidents_enabled,
    max_requests_per_day=settings.traffic_max_requests_per_day,
    max_requests_per_month=settings.traffic_max_requests_per_month,
    max_concurrent_requests=settings.traffic_max_concurrent_requests,
    allow_paid_usage=settings.traffic_allow_paid_usage,
)
tomtom_provider = TomTomTrafficProvider(
    api_key=settings.tomtom_api_key,
    base_url=settings.tomtom_base_url,
    cache=cache_manager,
    budget_guard=traffic_budget_guard,
    timeout_seconds=settings.http_timeout_seconds,
    refresh_seconds=settings.traffic_refresh_seconds,
)
weather_provider = OpenMeteoWeatherProvider(
    enabled=settings.weather_enabled,
    base_url=settings.weather_api_url,
    cache=cache_manager,
    timeout_seconds=settings.http_timeout_seconds,
    refresh_seconds=settings.weather_refresh_seconds,
)
traffic_engine = TrafficCongestionEngine(min_confidence=settings.traffic_min_confidence)
traffic_mapper = TrafficRouteMapper(traffic_engine=traffic_engine)
weather_engine = WeatherIntelligenceEngine(
    WeatherAdjustmentConfig(
        light_rain_multiplier=settings.weather_light_rain_multiplier,
        moderate_rain_multiplier=settings.weather_moderate_rain_multiplier,
        heavy_rain_multiplier=settings.weather_heavy_rain_multiplier,
    )
)
environment_manager = EnvironmentManager(
    traffic_provider=tomtom_provider,
    weather_provider=weather_provider,
    traffic_engine=traffic_engine,
    traffic_mapper=traffic_mapper,
    weather_engine=weather_engine,
    max_samples_per_route=settings.traffic_max_samples_per_route,
    traffic_ttl_seconds=settings.traffic_refresh_seconds,
    weather_ttl_seconds=settings.weather_refresh_seconds,
)
grounding_agent = AutonomousGroundingAgent(
    geocoder=geocoder,
    routing_provider=routing_provider,
    offline_demo_mode=settings.offline_demo_mode,
    food_intelligence_agent=food_intelligence_agent,
    prep_time_estimator=prep_time_estimator,
    review_engine=review_engine,
)
engine = SimulationEngine(
    time_scale=settings.sim_time_scale,
    demo_mode=settings.offline_demo_mode,
    timezone=settings.timezone,
    gbfs_order_threshold=settings.gbfs_order_threshold,
    upper_bound_speed_kmh=settings.upper_bound_speed_kmh,
    routing_provider=routing_provider,
    review_repository=review_repository,
    review_integrity=review_integrity,
    schedule_repository=schedule_repository,
    timely_config=TimelyOrderingConfig(
        enabled=settings.timely_ordering_enabled,
        delivery_slot_minutes=settings.delivery_slot_minutes,
        max_advance_order_hours=settings.max_advance_order_hours,
        default_kitchen_capacity=settings.default_kitchen_capacity,
        default_kitchen_slot_minutes=settings.default_kitchen_slot_minutes,
        operational_buffer_mins=settings.default_operational_buffer_mins,
        handover_buffer_mins=settings.default_gate_handover_mins,
        scheduled_pool_window_mins=settings.scheduled_pool_window_mins,
        max_early_delivery_mins=settings.max_early_delivery_mins,
        max_late_delivery_mins=settings.max_late_delivery_mins,
        kot_reschedule_threshold_mins=settings.kot_reschedule_threshold_mins,
        persistence_enabled=settings.schedule_persistence_enabled,
        restore_on_startup=settings.schedule_restore_on_startup,
    ),
    environment_manager=environment_manager,
    rerouting_config=ReroutingConfig(
        enabled=settings.rerouting_enabled,
        min_improvement_percent=settings.rerouting_min_improvement_percent,
        cooldown_seconds=settings.rerouting_cooldown_seconds,
    ),
)
from config import settings, validate_production_settings
from database.auth_repository import AuthRepository
from security.auth import AuthContext, AuthService, Role, ROLE_PERMISSIONS, build_auth_dependency
from security.observability import (
    configure_otel,
    configure_structured_logging,
    metrics_registry,
    otel_status_dict,
    start_span,
)
from security.rate_limit import InMemorySlidingWindowRateLimiter, RedisRateLimiterBackend, classify_request_policy
from services.redis_client import RedisService
from services.sim_coordinator import SimCoordinator

validate_production_settings(settings)
auth_repo = AuthRepository()
auth_service = AuthService(
    secret_key=settings.jwt_secret_key,
    environment=settings.environment,
    access_ttl_seconds=settings.jwt_access_ttl_seconds,
    refresh_ttl_seconds=settings.jwt_refresh_ttl_seconds,
)
redis_service = RedisService(
    redis_url=settings.redis_url,
    environment=settings.environment,
    enabled=settings.redis_enabled,
    socket_timeout=settings.redis_socket_timeout_seconds,
)
sim_coordinator = SimCoordinator(
    replica_id=settings.replica_id,
    redis_service=redis_service,
    pg_engine_manager=pg_engine_manager,
)
rate_limiter = (
    RedisRateLimiterBackend(redis_service)
    if settings.redis_enabled
    else InMemorySlidingWindowRateLimiter()
)
_ml_semaphore = asyncio.Semaphore(4)
_require_any_auth = build_auth_dependency(lambda: auth_service, required=True)
_optional_auth = build_auth_dependency(lambda: auth_service, required=False)


async def _authorize_operational_request(
    request: Request,
    allowed_roles: tuple[Role, ...],
) -> Optional[AuthContext]:
    auth_hdr = request.headers.get("authorization")
    if auth_hdr and auth_hdr.lower().startswith("bearer "):
        tok = auth_hdr.split(" ", 1)[1].strip()
        ctx = await auth_service.verify_access_token_async(tok, pg_engine_manager, auth_repo)
        if ctx.role not in allowed_roles and ctx.role != Role.ENGINEERING_ADMIN:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=f"Role {ctx.role.value} is not permitted")
        return ctx
    admin_hdr = request.headers.get("x-admin-key")
    if admin_hdr and settings.admin_api_key and hmac.compare_digest(admin_hdr.strip(), settings.admin_api_key):
        return None
    if settings.auth_enforced:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required")
    return None

manager = ConnectionManager(
    send_timeout_seconds=settings.websocket_send_timeout_seconds,
    max_connections=settings.ws_max_connections,
)
_simulation_task: Optional[asyncio.Task[None]] = None
_env_refresh_task: Optional[asyncio.Task[None]] = None


async def environmental_refresh_loop() -> None:
    """
    Independent bounded background refresh loop for live traffic & weather.
    Never blocks the 1s simulation loop or performs HTTP calls while holding engine.lock.
    """
    while True:
        await asyncio.sleep(settings.traffic_refresh_seconds)
        if not engine.running:
            continue
        if not (tomtom_provider.budget_guard.enabled or weather_provider.enabled):
            continue
        active_riders = [
            (r.rider_id, r.route_version, [list(p) for p in r.route_coords])
            for r in list(engine.riders.values())
            if r.state != RiderState.IDLE and len(r.route_coords) >= 2
        ]
        for rider_id, r_ver, r_coords in active_riders:
            try:
                eval_res = await environment_manager.evaluate_route(
                    route_coords=r_coords,
                    rider_id=rider_id,
                    route_version=r_ver,
                )
                await engine.apply_environmental_refresh(
                    rider_id=rider_id,
                    expected_route_version=r_ver,
                    segment_multipliers=eval_res.segment_multipliers,
                    closed_indices=eval_res.closed_segment_indices,
                    weather_uncertainty_factor=eval_res.weather_adjustment.uncertainty_factor,
                )
            except Exception:
                continue


_idempotency_cache: dict[str, dict[str, Any]] = {}


def _check_idempotency(key: Optional[str]) -> Optional[dict[str, Any]]:
    if not key or not key.strip():
        return None
    cleaned = key.strip()[:128]
    return _idempotency_cache.get(cleaned)


def _store_idempotency(key: Optional[str], result: dict[str, Any]) -> None:
    if not key or not key.strip():
        return
    cleaned = key.strip()[:128]
    if len(_idempotency_cache) >= 512:
        _idempotency_cache.pop(next(iter(_idempotency_cache)))
    _idempotency_cache[cleaned] = dict(result)


def _ensure_single_env_task() -> asyncio.Task[None]:
    global _env_refresh_task
    if _env_refresh_task is None or _env_refresh_task.done():
        _env_refresh_task = asyncio.create_task(environmental_refresh_loop())
    return _env_refresh_task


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
    configure_structured_logging()
    configure_otel(
        app,
        enabled=settings.otel_enabled,
        endpoint=settings.otel_exporter_endpoint,
        sample_ratio=settings.otel_sample_ratio,
    )
    await cache_manager.initialize()
    await review_repository.initialize()
    await schedule_repository.initialize()
    await redis_service.initialize()
    await auth_service.seed_dev_users_pg(pg_engine_manager, auth_repo)
    from core.ml_inference import ml_inference_service
    ml_inference_service.load()
    manager.attach_redis(redis_service, settings.replica_id, redis_service.key("events", "ws"))
    await manager.start_pubsub_listener()
    sim_ctrl_task = asyncio.create_task(_sim_ctrl_listener_loop())
    task = _ensure_single_simulation_task()
    env_task = _ensure_single_env_task()
    try:
        yield
    finally:
        for t in (task, env_task, sim_ctrl_task):
            if not t.done():
                t.cancel()
                with suppress(asyncio.CancelledError):
                    await t
        await manager.close_all()
        await redis_service.close()
        await tomtom_provider.aclose()
        await weather_provider.aclose()
        await gemini_client.aclose()
        await geocoder.aclose()
        await routing_provider.aclose()
        await schedule_repository.close()
        await review_repository.close()
        await cache_manager.close()
        if pg_engine_manager is not None:
            await pg_engine_manager.dispose()


app = FastAPI(
    title="ZestFlow Simulation API",
    version="2.0.0",
    description="Phase 2 FastAPI + WebSocket simulator with Nominatim geocoding, OSRM routing, and aiosqlite caching.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.frontend_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)


@app.middleware("http")
async def _phase11a_security_and_observability_middleware(request: Request, call_next):
    import uuid

    correlation_id = request.headers.get("x-correlation-id") or uuid.uuid4().hex
    t0 = time.perf_counter()

    if settings.rate_limit_enabled:
        client_host = request.client.host if request.client else "unknown"
        policy = classify_request_policy(request.url.path)
        if isinstance(rate_limiter, RedisRateLimiterBackend):
            decision = await rate_limiter.check_async(client_host, policy)
        else:
            decision = rate_limiter.check(client_host, policy)
        if not decision.allowed:
            metrics_registry.record_rate_limit(policy.name)
            return JSONResponse(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                content={"detail": f"Rate limit exceeded for policy '{policy.name}'"},
                headers={
                    "Retry-After": str(decision.retry_after_seconds),
                    "X-RateLimit-Limit": str(decision.limit),
                    "X-RateLimit-Remaining": "0",
                    "X-Correlation-ID": correlation_id,
                },
            )

    route = request.scope.get("route")
    metric_path = getattr(route, "path", None) or request.url.path
    with start_span(
        f"http.{request.method}.{metric_path}",
        {"http.method": request.method, "http.route": metric_path, "correlation_id": correlation_id},
    ):
        response = await call_next(request)
    dur_ms = (time.perf_counter() - t0) * 1000.0
    metrics_registry.record_http(request.method, metric_path, response.status_code, dur_ms)
    response.headers["X-Correlation-ID"] = correlation_id
    return response


@app.middleware("http")
async def _limit_request_body_size(request: Request, call_next):
    content_length = request.headers.get("content-length")
    if content_length is not None:
        try:
            if int(content_length) > settings.max_request_body_bytes:
                return JSONResponse(
                    status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                    content={"detail": "Request payload exceeds maximum allowed size"},
                )
        except ValueError:
            return JSONResponse(
                status_code=status.HTTP_400_BAD_REQUEST,
                content={"detail": "Invalid Content-Length header"},
            )
    if request.method in ("POST", "PUT", "PATCH"):
        body = await request.body()
        if len(body) > settings.max_request_body_bytes:
            return JSONResponse(
                status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                content={"detail": "Request payload exceeds maximum allowed size"},
            )
    return await call_next(request)


@app.middleware("http")
async def _strip_api_prefix_middleware(request: Request, call_next):
    path = request.scope.get("path", "")
    if path == "/api":
        request.scope["path"] = "/"
    elif path.startswith("/api/"):
        request.scope["path"] = path[4:]
    return await call_next(request)


def _enforce_chaos_guard(x_admin_key: Optional[str]) -> None:
    if not settings.chaos_enabled:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Chaos simulation endpoints are disabled in this deployment.",
        )
    if settings.admin_api_key:
        if not x_admin_key or not hmac.compare_digest(
            x_admin_key.strip(), settings.admin_api_key
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Valid X-Admin-Key header required for chaos endpoints.",
            )


async def _ground_and_create_order(
    payload: CreateOrderRequest | SpawnPoolOrderRequest, *, customer: str | None = None, allow_pool: bool = True,
) -> dict[str, Any]:
    rest_entry = None
    item_entry = None
    loc_entry = None

    if payload.restaurant_id is not None:
        rest_entry = catalogue_service.get_restaurant(payload.restaurant_id)
        if rest_entry is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Unknown restaurant_id: {payload.restaurant_id}",
            )
        if not rest_entry.available:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Restaurant {rest_entry.name} is currently unavailable",
            )

    if payload.menu_item_id is not None:
        item_entry = catalogue_service.get_menu_item(payload.menu_item_id)
        if item_entry is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Unknown menu_item_id: {payload.menu_item_id}",
            )
        if rest_entry is not None and item_entry.restaurant_id != rest_entry.restaurant_id:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail=f"Menu item {item_entry.item_id} does not belong to restaurant {rest_entry.restaurant_id}",
            )
        if rest_entry is None:
            rest_entry = catalogue_service.get_restaurant(item_entry.restaurant_id)
            if rest_entry is not None and not rest_entry.available:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"Restaurant {rest_entry.name} is currently unavailable",
                )
        if not item_entry.available:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Menu item {item_entry.name} is currently unavailable",
            )

    if payload.location_id is not None:
        loc_entry = catalogue_service.get_location(payload.location_id)
        if loc_entry is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Unknown location_id: {payload.location_id}",
            )

    resolved_restaurant = payload.restaurant or (rest_entry.name if rest_entry else "")
    resolved_food_item = payload.food_item or (item_entry.name if item_entry else "")
    resolved_location = payload.location or (loc_entry.gate_name if loc_entry else "")

    resolved_rest_coords = payload.restaurant_coords or (
        list(rest_entry.coords) if payload.restaurant_id and rest_entry else None
    )
    resolved_drop_coords = payload.drop_coords or (
        list(loc_entry.coords) if payload.location_id and loc_entry else None
    )
    if (resolved_rest_coords is None) != (resolved_drop_coords is None):
        if resolved_rest_coords is not None and resolved_drop_coords is None:
            matched_loc = loc_entry or catalogue_service.find_location_by_name(resolved_location)
            if matched_loc is not None:
                resolved_drop_coords = list(matched_loc.coords)
            else:
                resolved_rest_coords = None
        elif resolved_drop_coords is not None and resolved_rest_coords is None:
            matched_rest = rest_entry or catalogue_service.find_restaurant_by_name(resolved_restaurant)
            if matched_rest is not None:
                resolved_rest_coords = list(matched_rest.coords)
            else:
                resolved_drop_coords = None

    dispatch_started = False
    try:
        active_kitchen_orders = sum(
            1
            for o in list(engine.orders.values())
            if o.restaurant.strip().lower() == resolved_restaurant.strip().lower()
            and o.state == OrderState.KOT_FIRED_PREPARING
        )
        grounded = await grounding_agent.ground_order(
            restaurant=resolved_restaurant,
            food_item=resolved_food_item,
            location=resolved_location,
            restaurant_coords=resolved_rest_coords,
            drop_coords=resolved_drop_coords,
            route_coords=payload.route_coords,
            target_time=(payload.target_time.isoformat() if payload.target_time else None),
            active_kitchen_orders=active_kitchen_orders,
            sim_hour_ist=engine.sim_clock.hour,
            sim_eval_time=engine.sim_clock,
        )
        freshness = (
            payload.freshness_limit_mins
            if payload.freshness_limit_mins is not None
            else (item_entry.freshness_limit_mins if item_entry is not None else grounded.estimated_freshness_limit_mins)
        )
        kpt = (
            payload.kpt_mins
            if payload.kpt_mins is not None
            else (item_entry.estimated_kpt_mins if item_entry is not None else grounded.estimated_kpt_mins)
        )
        env_mults: Optional[list[float]] = None
        weather_unc = 0.0
        if not settings.offline_demo_mode and (
            tomtom_provider.budget_guard.enabled or weather_provider.enabled
        ):
            try:
                temp_sens = (
                    grounded.food_intelligence.temperature_sensitivity
                    if grounded.food_intelligence is not None
                    else "MEDIUM"
                )
                pack_sens = (
                    grounded.food_intelligence.packaging_sensitivity
                    if grounded.food_intelligence is not None
                    else "MEDIUM"
                )
                env_eval = await environment_manager.evaluate_route(
                    route_coords=grounded.route_coords,
                    target_time=payload.target_time,
                    temperature_sensitivity=temp_sens,
                    packaging_sensitivity=pack_sens,
                )
                env_mults = env_eval.segment_multipliers
                weather_unc = env_eval.weather_adjustment.uncertainty_factor
            except Exception:
                env_mults = None
                weather_unc = 0.0

        matched_rest_for_branch = rest_entry or catalogue_service.find_restaurant_by_name(resolved_restaurant)
        canonical_branch_id = (
            build_restaurant_branch_id(
                restaurant_name=matched_rest_for_branch.name,
                branch_hint=matched_rest_for_branch.address,
                coords=matched_rest_for_branch.coords,
            )
            if matched_rest_for_branch is not None
            else (grounded.restaurant_branch_id or None)
        )

        dispatch_started = True
        order = await engine.create_order(
            customer_session_id=customer,
            customer_checkout=customer is not None,
            allow_pool=allow_pool,
            restaurant=resolved_restaurant,
            food_item=resolved_food_item,
            location=resolved_location,
            target_time=payload.target_time,
            route_coords=grounded.route_coords,
            segment_distances_m=grounded.segment_distances_m,
            segment_durations_s=grounded.segment_durations_s,
            kpt_mins=kpt,
            freshness_limit_mins=freshness,
            food_intelligence=grounded.food_intelligence,
            prep_time_estimate=grounded.prep_time_estimate,
            restaurant_branch_id=canonical_branch_id,
            live_pulse_score=grounded.live_pulse_score,
            review_tags=grounded.review_tags,
            initial_traffic_multipliers=env_mults,
            weather_uncertainty_factor=weather_unc,
        )
        rec = engine.orders.get(order["order_id"])
        if rec is not None:
            matched_rest = rest_entry or catalogue_service.find_restaurant_by_name(resolved_restaurant)
            matched_item = item_entry or catalogue_service.find_menu_item_by_name(
                resolved_food_item, restaurant_id=(matched_rest.restaurant_id if matched_rest else None)
            )
            matched_loc = loc_entry or catalogue_service.find_location_by_name(resolved_location)
            rec.restaurant_id = matched_rest.restaurant_id if matched_rest else None
            rec.menu_item_id = matched_item.item_id if matched_item else None
            rec.location_id = matched_loc.location_id if matched_loc else None
            rec.campus_zone_id = (
                matched_loc.campus_zone_id
                if matched_loc
                else catalogue_service.resolve_zone_for_coords(rec.route_coords[-1])
            )
            rec.price_inr = matched_item.price_inr if matched_item else None
            rec.dietary_type = matched_item.dietary_type if matched_item else None
    except AmbiguousLocationError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail={"message": str(exc), "candidates": exc.candidates},
        ) from exc
    except CapacityConflictError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"message": str(exc), "alternative_slots": exc.alternative_slots},
        ) from exc
    except (
        InvalidLocationInputError,
        InvalidRouteCoordinatesError,
        ValidationDomainError,
    ) as exc:
        alt_slots = getattr(exc, "alternative_slots", [])
        detail: Any = (
            {"message": str(exc), "alternative_slots": alt_slots}
            if alt_slots
            else str(exc)
        )
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail=detail
        ) from exc
    except (LocationNotFoundError, UnreachableRouteError) as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)
        ) from exc
    except (GeocodingProviderError, RoutingProviderError) as exc:
        logger.warning("External map provider failure: %s", exc)
        error = HTTPException if dispatch_started else BeforeDispatchUnavailable
        raise error(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)
        ) from exc

    logger.info(
        "order_created order_id=%s restaurant=%s state=%s rider_id=%s is_pooled=%s offline_demo=%s",
        order.get("order_id"),
        resolved_restaurant,
        order.get("state"),
        order.get("rider_id"),
        order.get("is_pooled"),
        settings.offline_demo_mode,
    )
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
            1
            for order in snapshot["orders"]
            if order["state"] not in ("DELIVERED", "CANCELLED")
        ),
        "riders": len(snapshot["riders"]),
    }


@app.get("/simulation/state", response_model=SimulationSnapshot)
async def get_simulation_state() -> dict[str, Any]:
    return engine.get_snapshot()


@app.post("/simulation/start", response_model=SimulationControlResponse)
async def start_simulation(
    x_admin_key: Optional[str] = Header(default=None, alias="X-Admin-Key"),
) -> dict[str, Any]:
    _enforce_chaos_guard(x_admin_key)
    _ensure_single_simulation_task()
    return await engine.start()


@app.post("/simulation/pause", response_model=SimulationControlResponse)
async def pause_simulation(
    x_admin_key: Optional[str] = Header(default=None, alias="X-Admin-Key"),
) -> dict[str, Any]:
    _enforce_chaos_guard(x_admin_key)
    return await engine.pause()


@app.post("/simulation/reset", response_model=SimulationControlResponse)
async def reset_simulation(
    x_admin_key: Optional[str] = Header(default=None, alias="X-Admin-Key"),
) -> dict[str, Any]:
    _enforce_chaos_guard(x_admin_key)
    _ensure_single_simulation_task()
    _idempotency_cache.clear()
    result = await engine.reset()
    await manager.broadcast(engine.get_snapshot())
    return result


@app.post(
    "/orders/create",
    response_model=CreateOrderResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_order(
    payload: CreateOrderRequest,
    response: Response,
    x_idempotency_key: Optional[str] = Header(default=None, alias="X-Idempotency-Key"),
    x_customer_session: Optional[str] = Header(default=None, alias="X-Customer-Session"),
) -> dict[str, Any]:
    cached = _check_idempotency(x_idempotency_key)
    if cached is not None:
        tok = engine.get_order_review_token(cached["order_id"])
        if tok:
            response.headers["X-Review-Token"] = tok
        return cached
    order = await _ground_and_create_order(payload)
    rec = engine.orders.get(order["order_id"])
    if rec is not None and x_customer_session:
        rec.customer_session_id = x_customer_session.strip()[:128]
    tok = engine.get_order_review_token(order["order_id"])
    if tok:
        response.headers["X-Review-Token"] = tok
    res = {
        "success": True,
        "order_id": order["order_id"],
        "state": order["state"],
    }
    _store_idempotency(x_idempotency_key, res)
    return res


@app.post("/chaos/traffic", response_model=ChaosSuccessResponse)
async def chaos_traffic(
    payload: TrafficChaosRequest,
    x_admin_key: Optional[str] = Header(default=None, alias="X-Admin-Key"),
) -> dict[str, Any]:
    _enforce_chaos_guard(x_admin_key)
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

    logger.info(
        "chaos_traffic rider_id=%s route_version=%s segment_index=%s mult=%.2f",
        payload.rider_id,
        payload.route_version,
        payload.segment_index,
        payload.traffic_multiplier,
    )
    await manager.broadcast(engine.get_snapshot())
    return result


@app.post("/chaos/kitchen-delay", response_model=ChaosSuccessResponse)
async def chaos_kitchen_delay(
    payload: KitchenDelayRequest,
    x_admin_key: Optional[str] = Header(default=None, alias="X-Admin-Key"),
) -> dict[str, Any]:
    _enforce_chaos_guard(x_admin_key)
    try:
        result = await engine.inject_kitchen_delay(
            order_id=payload.order_id,
            delay_minutes=payload.delay_minutes,
        )
    except NotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ConflictError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc

    logger.info(
        "chaos_kitchen_delay order_id=%s delay_minutes=%.2f",
        payload.order_id,
        payload.delay_minutes,
    )
    await manager.broadcast(engine.get_snapshot())
    return result


@app.post("/chaos/spawn-pool-order", response_model=SpawnPoolOrderResponse)
async def chaos_spawn_pool_order(
    payload: SpawnPoolOrderRequest,
    x_idempotency_key: Optional[str] = Header(default=None, alias="X-Idempotency-Key"),
    x_admin_key: Optional[str] = Header(default=None, alias="X-Admin-Key"),
) -> dict[str, Any]:
    _enforce_chaos_guard(x_admin_key)
    cached = _check_idempotency(x_idempotency_key)
    if cached is not None:
        return cached
    order = await _ground_and_create_order(payload)
    res = {
        "success": True,
        "order_id": order["order_id"],
        "state": order["state"],
        "rider_id": order["rider_id"],
        "is_pooled": order["is_pooled"],
    }
    _store_idempotency(x_idempotency_key, res)
    return res


def _resolve_branch_id_for_query(
    restaurant: str,
    location: Optional[str],
    restaurant_branch_id: Optional[str],
) -> str:
    if restaurant_branch_id and restaurant_branch_id.strip():
        return restaurant_branch_id.strip()
    if location and location.strip():
        return build_restaurant_branch_id(restaurant_name=restaurant, branch_hint=location.strip())
    for order in reversed(list(engine.orders.values())):
        if (
            order.restaurant.strip().lower() == restaurant.strip().lower()
            and order.restaurant_branch_id
        ):
            return order.restaurant_branch_id
    return build_restaurant_branch_id(restaurant_name=restaurant)


@app.get("/reviews/pulse", response_model=PulseEndpointResponse)
async def get_reviews_pulse(
    restaurant: str = Query(..., min_length=1, max_length=120),
    food_item: Optional[str] = Query(default=None, max_length=120),
    location: Optional[str] = Query(default=None, max_length=160),
    restaurant_branch_id: Optional[str] = Query(default=None, max_length=160),
    include_demo: bool = Query(default=False),
) -> PulseEndpointResponse:
    branch_id = _resolve_branch_id_for_query(restaurant, location, restaurant_branch_id)
    rest_pulse, _ = await review_engine.get_pulse(
        restaurant_name=restaurant,
        restaurant_branch_id=branch_id,
        sim_eval_time=engine.sim_clock,
        food_item=None,
        include_demo=include_demo,
    )
    dish_pulse = None
    if food_item and food_item.strip():
        dish_pulse, _ = await review_engine.get_pulse(
            restaurant_name=restaurant,
            restaurant_branch_id=branch_id,
            sim_eval_time=engine.sim_clock,
            food_item=food_item.strip(),
            include_demo=include_demo,
        )
    active = dish_pulse if dish_pulse is not None else rest_pulse
    telemetry = await review_repository.get_operational_metrics(
        normalize_restaurant_slug(restaurant)
    )
    return PulseEndpointResponse(
        dish_pulse=dish_pulse,
        restaurant_pulse=rest_pulse,
        live_pulse_score=active.live_pulse_score,
        review_tags=active.review_tags,
        operational_reliability=telemetry,
    )


@app.get("/reviews/restaurant", response_model=RestaurantReviewsResponse)
async def get_restaurant_reviews(
    restaurant: str = Query(..., min_length=1, max_length=120),
    food_item: Optional[str] = Query(default=None, max_length=120),
    location: Optional[str] = Query(default=None, max_length=160),
    restaurant_branch_id: Optional[str] = Query(default=None, max_length=160),
    include_demo: bool = Query(default=False),
) -> RestaurantReviewsResponse:
    branch_id = _resolve_branch_id_for_query(restaurant, location, restaurant_branch_id)
    pulse, records = await review_engine.get_pulse(
        restaurant_name=restaurant,
        restaurant_branch_id=branch_id,
        sim_eval_time=engine.sim_clock,
        food_item=food_item.strip() if food_item else None,
        include_demo=include_demo,
    )
    return RestaurantReviewsResponse(
        restaurant_branch_id=branch_id,
        restaurant_name=restaurant,
        food_item=food_item.strip() if food_item else None,
        pulse=pulse,
        reviews=records,
    )


@app.post(
    "/reviews/submit",
    response_model=SubmitReviewResponse,
    status_code=status.HTTP_201_CREATED,
)
async def submit_verified_review(
    payload: SubmitReviewRequest,
    x_review_token: Optional[str] = Header(default=None, alias="X-Review-Token"),
) -> SubmitReviewResponse:
    order = engine.orders.get(payload.order_id)
    if order is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Unknown order_id: {payload.order_id}",
        )

    if order.state != OrderState.DELIVERED:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Order {payload.order_id} is in state {order.state.value}; reviews require DELIVERED state",
        )

    provided_token = x_review_token or payload.review_token
    if not provided_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing order review authorization token (X-Review-Token header required)",
        )

    try:
        record = await review_engine.submit_verified_order_review(
            order_id=order.order_id,
            restaurant_name=order.restaurant,
            restaurant_branch_id=order.restaurant_branch_id,
            food_item=order.food_item,
            rating=payload.rating,
            review_text=payload.review_text,
            provided_token=provided_token,
            sim_now=engine.sim_clock,
            created_at=payload.created_at,
            actor_key=f"order:{order.order_id}",
        )
    except ReviewAuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except (DuplicateOrderReviewError, DuplicateExternalReviewError) as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    except ReviewRateLimitError as exc:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail=str(exc)
        ) from exc
    except ReviewValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail=str(exc)
        ) from exc

    pulse, _ = await review_engine.get_pulse(
        restaurant_name=order.restaurant,
        restaurant_branch_id=order.restaurant_branch_id,
        sim_eval_time=engine.sim_clock,
        food_item=order.food_item,
        bypass_cache=True,
        restaurant_id=order.restaurant_id,
    )
    # Also refresh restaurant-level pulse cache immediately after review submission.
    await review_engine.get_pulse(
        restaurant_name=order.restaurant,
        restaurant_branch_id=order.restaurant_branch_id,
        sim_eval_time=engine.sim_clock,
        food_item=None,
        bypass_cache=True,
        restaurant_id=order.restaurant_id,
    )
    await engine.update_order_live_pulse(
        restaurant_branch_id=order.restaurant_branch_id,
        food_item=order.food_item,
        live_pulse_score=pulse.live_pulse_score,
        review_tags=pulse.review_tags,
    )
    await manager.broadcast(engine.get_snapshot())

    return SubmitReviewResponse(
        success=True,
        review_id=record.review_id,
        order_id=record.order_id or order.order_id,
        restaurant_branch_id=record.restaurant_branch_id,
        food_item=record.food_item,
        verified_order=record.verified_order,
        verification_status=record.verification_status,
        sentiment_score=record.sentiment_score,
        aspect_tags=record.aspect_tags,
        updated_live_pulse_score=pulse.live_pulse_score,
        updated_review_tags=pulse.review_tags,
    )


def _authorize_order_review(
    order: Any,
    *,
    x_review_token: Optional[str],
    body_token: Optional[str],
    x_customer_session: Optional[str],
) -> tuple[Optional[str], bool]:
    """
    Verify order ownership using either an HMAC order-scoped review token or the
    trusted X-Customer-Session recorded at order creation. Never trusts order_id alone.
    """
    provided_token = (x_review_token or body_token or "").strip()
    if provided_token:
        if not review_integrity.verify_order_review_token(order.order_id, provided_token):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Invalid order review authorization token",
            )
        return provided_token, False

    provided_session = (x_customer_session or "").strip()
    if provided_session:
        if not order.customer_session_id or not hmac.compare_digest(
            provided_session, order.customer_session_id
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Customer session is not authorized to review this order",
            )
        return None, True

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Missing order review authorization (X-Review-Token or matching X-Customer-Session required)",
    )


@app.get(
    "/orders/{order_id}/review-eligibility",
    response_model=OrderReviewEligibilityResponse,
)
async def get_order_review_eligibility(
    order_id: str,
    x_review_token: Optional[str] = Header(default=None, alias="X-Review-Token"),
    x_customer_session: Optional[str] = Header(default=None, alias="X-Customer-Session"),
) -> OrderReviewEligibilityResponse:
    order = engine.orders.get(order_id)
    if order is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Unknown order_id: {order_id}",
        )
    _authorize_order_review(
        order,
        x_review_token=x_review_token,
        body_token=None,
        x_customer_session=x_customer_session,
    )
    existing = await review_repository.get_order_reviews_by_scope(
        order_id, order_uid=order.order_uid
    )
    rest_rev = existing.get("RESTAURANT")
    food_rev = existing.get("FOOD_ITEM")

    if order.state != OrderState.DELIVERED:
        return OrderReviewEligibilityResponse(
            order_id=order.order_id,
            order_state=order.state.value,
            can_review_restaurant=False,
            can_review_food_item=False,
            restaurant_review_submitted=rest_rev is not None,
            food_item_review_submitted=food_rev is not None,
            eligibility_block_reason=(
                f"Order is {order.state.value}; reviews are only allowed after delivery (DELIVERED)"
            ),
            restaurant_review_id=rest_rev.review_id if rest_rev else None,
            food_item_review_id=food_rev.review_id if food_rev else None,
        )

    can_rest = rest_rev is None
    can_food = food_rev is None
    block_reason: Optional[str] = None
    if not can_rest and not can_food:
        block_reason = "Both restaurant and food item reviews have already been submitted for this order"

    return OrderReviewEligibilityResponse(
        order_id=order.order_id,
        order_state=order.state.value,
        can_review_restaurant=can_rest,
        can_review_food_item=can_food,
        restaurant_review_submitted=rest_rev is not None,
        food_item_review_submitted=food_rev is not None,
        eligibility_block_reason=block_reason,
        restaurant_review_id=rest_rev.review_id if rest_rev else None,
        food_item_review_id=food_rev.review_id if food_rev else None,
    )


@app.post(
    "/orders/{order_id}/reviews",
    response_model=CreateOrderReviewResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_order_review(
    order_id: str,
    payload: CreateOrderReviewRequest,
    x_review_token: Optional[str] = Header(default=None, alias="X-Review-Token"),
    x_customer_session: Optional[str] = Header(default=None, alias="X-Customer-Session"),
) -> CreateOrderReviewResponse:
    order = engine.orders.get(order_id)
    if order is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Unknown order_id: {order_id}",
        )

    provided_token, verified_by_session = _authorize_order_review(
        order,
        x_review_token=x_review_token,
        body_token=payload.review_token,
        x_customer_session=x_customer_session,
    )

    if order.state != OrderState.DELIVERED:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Order {order_id} is in state {order.state.value}; reviews require DELIVERED state",
        )

    rest_id = order.restaurant_id or normalize_restaurant_slug(order.restaurant)
    menu_id = order.menu_item_id if payload.review_scope == "FOOD_ITEM" else None
    wall_now = datetime.now(settings.timezone)
    eval_now = max(engine.sim_clock, wall_now)

    try:
        record = await review_engine.submit_verified_order_review(
            order_id=order.order_id,
            restaurant_name=order.restaurant,
            restaurant_branch_id=order.restaurant_branch_id,
            food_item=order.food_item,
            rating=float(payload.rating),
            review_text=payload.review_text,
            provided_token=provided_token,
            sim_now=eval_now,
            created_at=payload.created_at or eval_now,
            actor_key=f"order:{order.order_uid}:{payload.review_scope}",
            restaurant_id=rest_id,
            menu_item_id=menu_id,
            review_scope=payload.review_scope,
            quality_tags=payload.quality_tags,
            structured_ratings=payload.structured_ratings,
            reviewer_display_name=payload.reviewer_display_name,
            customer_session_id=order.customer_session_id,
            order_uid=order.order_uid,
            skip_token_check=verified_by_session,
        )
    except ReviewAuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except (DuplicateOrderReviewError, DuplicateExternalReviewError) as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    except ReviewRateLimitError as exc:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail=str(exc)
        ) from exc
    except ReviewValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail=str(exc)
        ) from exc

    pulse, _ = await review_engine.get_pulse(
        restaurant_name=order.restaurant,
        restaurant_branch_id=order.restaurant_branch_id,
        sim_eval_time=engine.sim_clock,
        food_item=order.food_item,
        bypass_cache=True,
        restaurant_id=order.restaurant_id,
    )
    # Also refresh restaurant-level pulse cache immediately after review submission.
    await review_engine.get_pulse(
        restaurant_name=order.restaurant,
        restaurant_branch_id=order.restaurant_branch_id,
        sim_eval_time=engine.sim_clock,
        food_item=None,
        bypass_cache=True,
        restaurant_id=order.restaurant_id,
    )
    await engine.update_order_live_pulse(
        restaurant_branch_id=order.restaurant_branch_id,
        food_item=order.food_item,
        live_pulse_score=pulse.live_pulse_score,
        review_tags=pulse.review_tags,
    )
    await manager.broadcast(engine.get_snapshot())

    return CreateOrderReviewResponse(
        success=True,
        review_id=record.review_id,
        order_id=order.order_id,
        restaurant_id=record.restaurant_id,
        menu_item_id=record.menu_item_id,
        review_scope=record.review_scope,
        rating=int(round(record.rating)),
        quality_tags=list(record.quality_tags),
        verified_order=record.verified_order,
        is_demo_review=record.is_demo,
        created_at=record.created_at,
        updated_live_pulse_score=pulse.live_pulse_score,
    )


@app.get("/restaurants/{restaurant_id}/reviews", response_model=ReviewListResponse)
async def list_restaurant_reviews(
    restaurant_id: str,
    sort: ReviewSortOption = Query(default="latest"),
    rating: Optional[int] = Query(default=None, ge=1, le=5),
    sentiment: ReviewSentimentFilter = Query(default="all"),
    window_hours: Optional[float] = Query(default=None, gt=0.0, le=720.0),
    review_scope: Optional[ReviewScope] = Query(default=None),
    verified_only: bool = Query(default=True),
    include_demo: bool = Query(default=False),
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
) -> ReviewListResponse:
    r = catalogue_service.get_restaurant(restaurant_id)
    if r is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Unknown restaurant_id: {restaurant_id}",
        )
    branch_id = build_restaurant_branch_id(
        restaurant_name=r.name, branch_hint=r.address, coords=r.coords
    )
    eval_dt = max(engine.sim_clock, datetime.now(settings.timezone))
    eval_ts = eval_dt.timestamp()
    start_ts = eval_ts - (window_hours * 3600.0) if window_hours is not None else None

    all_rows = await review_repository.list_all_reviews_for_summary(
        restaurant_id=r.restaurant_id,
        restaurant_branch_id=branch_id,
        verified_only=verified_only,
        include_demo=include_demo,
    )
    summary = build_review_summary_from_records(
        all_rows,
        restaurant_id=r.restaurant_id,
        menu_item_id=None,
        eval_time=eval_dt,
    )
    rows, total = await review_repository.query_customer_reviews(
        restaurant_id=r.restaurant_id,
        restaurant_branch_id=branch_id,
        review_scope=review_scope,
        sort=sort,
        rating=rating,
        sentiment=sentiment,
        start_ts=start_ts,
        verified_only=verified_only,
        include_demo=include_demo,
        limit=limit,
        offset=offset,
    )
    return ReviewListResponse(
        restaurant_id=r.restaurant_id,
        restaurant_name=r.name,
        menu_item_id=None,
        food_item=None,
        historical_average_rating=summary.average_rating,
        total_review_count=summary.total_review_count,
        recent_48h_average_rating=summary.recent_average_rating,
        recent_48h_review_count=summary.recent_review_count,
        live_pulse_score=summary.live_pulse_score,
        confidence=summary.confidence,
        rating_distribution=summary.rating_distribution,
        positive_tags=summary.positive_tags,
        critical_tags=summary.critical_tags,
        reviews=[to_public_review_item(row) for row in rows],
        total=total,
        limit=limit,
        offset=offset,
        has_more=(offset + len(rows)) < total,
        data_status=summary.data_status,
    )


@app.get(
    "/restaurants/{restaurant_id}/reviews/summary",
    response_model=ReviewSummaryResponse,
)
async def get_restaurant_review_summary(
    restaurant_id: str,
    verified_only: bool = Query(default=True),
    include_demo: bool = Query(default=False),
) -> ReviewSummaryResponse:
    r = catalogue_service.get_restaurant(restaurant_id)
    if r is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Unknown restaurant_id: {restaurant_id}",
        )
    branch_id = build_restaurant_branch_id(
        restaurant_name=r.name, branch_hint=r.address, coords=r.coords
    )
    all_rows = await review_repository.list_all_reviews_for_summary(
        restaurant_id=r.restaurant_id,
        restaurant_branch_id=branch_id,
        verified_only=verified_only,
        include_demo=include_demo,
    )
    return build_review_summary_from_records(
        all_rows,
        restaurant_id=r.restaurant_id,
        menu_item_id=None,
        eval_time=max(engine.sim_clock, datetime.now(settings.timezone)),
    )


@app.get(
    "/restaurants/{restaurant_id}/menu/{menu_item_id}/reviews",
    response_model=ReviewListResponse,
)
async def list_menu_item_reviews(
    restaurant_id: str,
    menu_item_id: str,
    sort: ReviewSortOption = Query(default="latest"),
    rating: Optional[int] = Query(default=None, ge=1, le=5),
    sentiment: ReviewSentimentFilter = Query(default="all"),
    window_hours: Optional[float] = Query(default=None, gt=0.0, le=720.0),
    verified_only: bool = Query(default=True),
    include_demo: bool = Query(default=False),
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
) -> ReviewListResponse:
    r = catalogue_service.get_restaurant(restaurant_id)
    if r is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Unknown restaurant_id: {restaurant_id}",
        )
    item = catalogue_service.get_menu_item(menu_item_id)
    if item is None or item.restaurant_id != r.restaurant_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Menu item {menu_item_id} not found for restaurant {restaurant_id}",
        )
    branch_id = build_restaurant_branch_id(
        restaurant_name=r.name, branch_hint=r.address, coords=r.coords
    )
    eval_dt = max(engine.sim_clock, datetime.now(settings.timezone))
    eval_ts = eval_dt.timestamp()
    start_ts = eval_ts - (window_hours * 3600.0) if window_hours is not None else None

    all_rows = await review_repository.list_all_reviews_for_summary(
        restaurant_id=r.restaurant_id,
        restaurant_branch_id=branch_id,
        menu_item_id=item.item_id,
        verified_only=verified_only,
        include_demo=include_demo,
    )
    summary = build_review_summary_from_records(
        all_rows,
        restaurant_id=r.restaurant_id,
        menu_item_id=item.item_id,
        eval_time=eval_dt,
    )
    rows, total = await review_repository.query_customer_reviews(
        restaurant_id=r.restaurant_id,
        restaurant_branch_id=branch_id,
        menu_item_id=item.item_id,
        review_scope="FOOD_ITEM",
        sort=sort,
        rating=rating,
        sentiment=sentiment,
        start_ts=start_ts,
        verified_only=verified_only,
        include_demo=include_demo,
        limit=limit,
        offset=offset,
    )
    return ReviewListResponse(
        restaurant_id=r.restaurant_id,
        restaurant_name=r.name,
        menu_item_id=item.item_id,
        food_item=item.name,
        historical_average_rating=summary.average_rating,
        total_review_count=summary.total_review_count,
        recent_48h_average_rating=summary.recent_average_rating,
        recent_48h_review_count=summary.recent_review_count,
        live_pulse_score=summary.live_pulse_score,
        confidence=summary.confidence,
        rating_distribution=summary.rating_distribution,
        positive_tags=summary.positive_tags,
        critical_tags=summary.critical_tags,
        reviews=[to_public_review_item(row) for row in rows],
        total=total,
        limit=limit,
        offset=offset,
        has_more=(offset + len(rows)) < total,
        data_status=summary.data_status,
    )


@app.get(
    "/restaurants/{restaurant_id}/menu/{menu_item_id}/reviews/summary",
    response_model=ReviewSummaryResponse,
)
async def get_menu_item_review_summary(
    restaurant_id: str,
    menu_item_id: str,
    verified_only: bool = Query(default=True),
    include_demo: bool = Query(default=False),
) -> ReviewSummaryResponse:
    r = catalogue_service.get_restaurant(restaurant_id)
    if r is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Unknown restaurant_id: {restaurant_id}",
        )
    item = catalogue_service.get_menu_item(menu_item_id)
    if item is None or item.restaurant_id != r.restaurant_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Menu item {menu_item_id} not found for restaurant {restaurant_id}",
        )
    branch_id = build_restaurant_branch_id(
        restaurant_name=r.name, branch_hint=r.address, coords=r.coords
    )
    all_rows = await review_repository.list_all_reviews_for_summary(
        restaurant_id=r.restaurant_id,
        restaurant_branch_id=branch_id,
        menu_item_id=item.item_id,
        verified_only=verified_only,
        include_demo=include_demo,
    )
    return build_review_summary_from_records(
        all_rows,
        restaurant_id=r.restaurant_id,
        menu_item_id=item.item_id,
        eval_time=max(engine.sim_clock, datetime.now(settings.timezone)),
    )


@app.get("/scheduling/slots", response_model=SlotsResponse)
async def get_scheduling_slots(
    restaurant: str = Query(..., min_length=1, max_length=120),
    horizon_hours: int = Query(default=4, ge=1, le=24),
    estimated_lead_mins: float = Query(default=15.0, ge=0.0, le=120.0),
) -> SlotsResponse:
    slots = engine.timely_ordering.delivery_slots.get_available_slots(
        restaurant=restaurant,
        start_dt=engine.sim_clock,
        horizon_hours=horizon_hours,
        estimated_lead_mins=estimated_lead_mins,
    )
    return SlotsResponse(
        restaurant=restaurant,
        slot_minutes=engine.timely_ordering.delivery_slots.slot_minutes,
        sim_time=engine.sim_clock.isoformat(),
        slots=slots,
    )


@app.get("/scheduling/kitchen-capacity", response_model=KitchenCapacityResponse)
async def get_kitchen_capacity(
    restaurant: str = Query(..., min_length=1, max_length=120),
    slot_time: Optional[datetime] = Query(default=None),
) -> KitchenCapacityResponse:
    target_dt = slot_time.astimezone(settings.timezone) if slot_time else engine.sim_clock
    return engine.timely_ordering.kitchen_capacity.get_status(restaurant, target_dt)


@app.get("/scheduling/orders/{order_id}", response_model=ScheduledOrderDetailResponse)
async def get_scheduled_order(order_id: str) -> ScheduledOrderDetailResponse:
    try:
        plan, meta = engine.get_scheduled_order_detail(order_id)
    except NotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    return ScheduledOrderDetailResponse(
        plan=plan,
        eta=meta["eta"],
        prediction=meta["prediction"],
    )


@app.post("/scheduling/estimate", response_model=ScheduleEstimateResponse)
async def estimate_schedule(payload: ScheduleEstimateRequest) -> ScheduleEstimateResponse:
    restaurant_name = payload.restaurant
    food_name = payload.food_item
    location_name = payload.location
    kpt_override = payload.kpt_mins

    if payload.restaurant_id:
        rest_item = catalogue_service.get_restaurant(payload.restaurant_id)
        if rest_item is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Unknown restaurant_id: {payload.restaurant_id}",
            )
        if restaurant_name and restaurant_name.strip().lower() != rest_item.name.strip().lower():
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail=f"restaurant '{restaurant_name}' does not match restaurant_id '{payload.restaurant_id}'",
            )
        restaurant_name = rest_item.name
        if kpt_override is None and not payload.menu_item_id:
            kpt_override = rest_item.estimated_kpt_mins

    if payload.menu_item_id:
        menu_item = catalogue_service.get_menu_item(payload.menu_item_id)
        if menu_item is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Unknown menu_item_id: {payload.menu_item_id}",
            )
        if payload.restaurant_id and menu_item.restaurant_id != payload.restaurant_id:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail=f"menu_item_id '{payload.menu_item_id}' does not belong to restaurant_id '{payload.restaurant_id}'",
            )
        if food_name and food_name.strip().lower() != menu_item.name.strip().lower():
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail=f"food_item '{food_name}' does not match menu_item_id '{payload.menu_item_id}'",
            )
        food_name = menu_item.name
        if kpt_override is None:
            kpt_override = menu_item.estimated_kpt_mins

    if payload.location_id:
        loc_item = catalogue_service.get_location(payload.location_id)
        if loc_item is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Unknown location_id: {payload.location_id}",
            )
        if location_name and location_name.strip().lower() != loc_item.gate_name.strip().lower():
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail=f"location '{location_name}' does not match location_id '{payload.location_id}'",
            )
        location_name = loc_item.gate_name

    assert restaurant_name is not None and food_name is not None and location_name is not None
    intel = build_rule_based_food_intelligence(
        restaurant=restaurant_name,
        food_item=food_name,
        campus_location=location_name,
    )
    kpt = kpt_override if kpt_override is not None else intel.estimated_kpt_mins
    transit = payload.transit_mins if payload.transit_mins is not None else 5.0
    target_dt = payload.target_time.astimezone(settings.timezone) if payload.target_time else None
    est = engine.timely_ordering.estimate_schedule(
        restaurant=restaurant_name,
        food_item=food_name,
        sim_now=engine.sim_clock,
        target_dt=target_dt,
        kpt_mins=kpt,
        min_kpt_mins=intel.minimum_kpt_mins,
        max_kpt_mins=intel.maximum_kpt_mins,
        transit_mins=transit,
    )
    return est.model_copy(update={"freshness_limit_mins": intel.freshness_limit_mins})


@app.post("/scheduling/reschedule", response_model=ScheduleActionResponse)
async def reschedule_order(payload: RescheduleOrderRequest) -> ScheduleActionResponse:
    try:
        plan = await engine.reschedule_scheduled_order(
            order_id=payload.order_id,
            new_target_time=payload.new_target_time,
        )
    except NotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except CapacityConflictError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"message": str(exc), "alternative_slots": exc.alternative_slots},
        ) from exc
    except ConflictError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    except ValidationDomainError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail={"message": str(exc), "alternative_slots": exc.alternative_slots},
        ) from exc

    await manager.broadcast(engine.get_snapshot())
    return ScheduleActionResponse(
        success=True,
        order_id=plan.order_id,
        schedule_status=plan.schedule_status,
        message=f"Rescheduled {plan.order_id} to target {plan.target_time}",
        plan=plan,
    )


def _enforce_order_cancellation_auth(
    order_id: str,
    x_customer_session: Optional[str],
    x_admin_key: Optional[str],
) -> None:
    """Enforce strict customer session (or admin) ownership before cancellation."""
    existing = engine.orders.get(order_id)
    if existing is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Order '{order_id}' not found",
        )
    if settings.admin_api_key and x_admin_key and hmac.compare_digest(
        x_admin_key.strip(), settings.admin_api_key
    ):
        return
    if x_customer_session is None or not x_customer_session.strip():
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="X-Customer-Session header is required to cancel an order.",
        )
    cleaned = x_customer_session.strip()[:128]
    if not existing.customer_session_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Order has no customer session ownership and cannot be cancelled via public endpoints.",
        )
    if not hmac.compare_digest(cleaned, existing.customer_session_id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Order belongs to a different customer session.",
        )


@app.post("/scheduling/cancel", response_model=ScheduleActionResponse)
async def cancel_scheduled_order(
    payload: CancelScheduledOrderRequest,
    x_customer_session: Optional[str] = Header(default=None, alias="X-Customer-Session"),
    x_admin_key: Optional[str] = Header(default=None, alias="X-Admin-Key"),
) -> ScheduleActionResponse:
    _enforce_order_cancellation_auth(payload.order_id, x_customer_session, x_admin_key)
    try:
        plan = await engine.cancel_scheduled_order(payload.order_id)
    except NotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ConflictError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc

    await manager.broadcast(engine.get_snapshot())
    return ScheduleActionResponse(
        success=True,
        order_id=plan.order_id,
        schedule_status=plan.schedule_status,
        message=f"Cancelled scheduled order {plan.order_id} and released slot reservations",
        plan=plan,
    )


@app.get("/environment/status", response_model=EnvironmentStatusResponse)
async def get_environment_status() -> EnvironmentStatusResponse:
    stats = await cache_manager.get_stats()
    return await environment_manager.get_status_payload(cache_stats=stats)


@app.get("/environment/traffic", response_model=TrafficEndpointResponse)
async def get_environment_traffic(
    lat: float = Query(default=17.5165, ge=-90.0, le=90.0),
    lon: float = Query(default=78.6272, ge=-180.0, le=180.0),
) -> TrafficEndpointResponse:
    return await environment_manager.get_traffic_payload(lat=lat, lon=lon)


@app.get("/environment/weather", response_model=WeatherEndpointResponse)
async def get_environment_weather(
    lat: float = Query(default=17.5205, ge=-90.0, le=90.0),
    lon: float = Query(default=78.6312, ge=-180.0, le=180.0),
    target_time: Optional[datetime] = Query(default=None),
) -> WeatherEndpointResponse:
    return await environment_manager.get_weather_payload(
        lat=lat, lon=lon, target_time=target_time
    )


async def _compute_restaurant_pulse_payload(
    restaurant_id: str,
    restaurant_name: str,
    restaurant_address: str,
    coords: list[float],
    include_demo: bool = False,
) -> RestaurantPulseResponse:
    branch_id = build_restaurant_branch_id(
        restaurant_name=restaurant_name,
        branch_hint=restaurant_address,
        coords=coords,
    )
    pulse_agg, _ = await review_engine.get_pulse(
        restaurant_name=restaurant_name,
        restaurant_branch_id=branch_id,
        sim_eval_time=max(engine.sim_clock, datetime.now(settings.timezone)),
        food_item=None,
        include_demo=include_demo,
        restaurant_id=restaurant_id,
    )
    telemetry = await review_repository.get_operational_metrics(
        normalize_restaurant_slug(restaurant_name)
    )
    return RestaurantPulseResponse(
        restaurant_id=restaurant_id,
        restaurant_name=restaurant_name,
        live_pulse_score=pulse_agg.live_pulse_score,
        lifetime_avg_rating=pulse_agg.lifetime_avg_rating,
        review_tags=pulse_agg.review_tags,
        eligible_count=pulse_agg.eligible_count,
        confidence=pulse_agg.confidence,
        preparation_performance=(
            telemetry
            if isinstance(telemetry, dict)
            else telemetry.model_dump(mode="json")
        ),
        contains_demo_data=pulse_agg.contains_demo_data,
    )


def _to_order_detail_view(rec: Any) -> OrderDetailView:
    base = rec.to_dict(engine.sim_clock)
    rider = engine.riders.get(rec.rider_id) if rec.rider_id else None
    return OrderDetailView(
        **base,
        kpt_total_mins=round(rec.kpt_total_mins, 2),
        freshness_violated=rec.freshness_violated,
        pool_id=rec.pool_id,
        executed_algorithm=rec.executed_algorithm,
        rider_coords=(
            [round(rider.lat, 6), round(rider.lon, 6)]
            if rider is not None
            else None
        ),
        route_coords=[list(pt) for pt in rec.route_coords],
        restaurant_id=rec.restaurant_id,
        menu_item_id=rec.menu_item_id,
        location_id=rec.location_id,
        campus_zone_id=rec.campus_zone_id,
        price_inr=rec.price_inr,
        dietary_type=rec.dietary_type,  # type: ignore[arg-type]
    )


def _with_customer_catalogue_metadata(restaurant: RestaurantSummary) -> RestaurantSummary:
    """Derive display facts from the authoritative menu, not the UI demo fixtures."""
    menu = catalogue_service.get_menu(restaurant.restaurant_id, available_only=False)
    orderable = [item for item in menu if item.available and restaurant.available]
    return restaurant.model_copy(update={
        "starting_price_inr": min((item.price_inr for item in orderable), default=None),
        "is_veg_only": all(item.dietary_type == "VEG" for item in menu) if menu else None,
        "available_menu_count": len(orderable),
    })


@app.get("/restaurants", response_model=RestaurantsListResponse)
async def list_restaurants(
    cuisine: Optional[str] = Query(default=None, max_length=64),
    available_only: bool = Query(default=True),
    include_demo_pulse: bool = Query(default=False),
) -> RestaurantsListResponse:
    entries = catalogue_service.list_restaurants(cuisine=cuisine, available_only=available_only)
    all_reviews = await review_repository.list_all_reviews_for_summary(
        verified_only=True,
        include_demo=include_demo_pulse,
    )
    by_rest: dict[str, list[Any]] = {}
    for rev in all_reviews:
        by_rest.setdefault(rev.restaurant_id, []).append(rev)
        by_rest.setdefault(rev.restaurant_branch_id, []).append(rev)

    enriched = []
    for r in entries:
        pulse = await _compute_restaurant_pulse_payload(
            restaurant_id=r.restaurant_id,
            restaurant_name=r.name,
            restaurant_address=r.address,
            coords=r.coords,
            include_demo=include_demo_pulse,
        )
        branch_id = build_restaurant_branch_id(
            restaurant_name=r.name, branch_hint=r.address, coords=r.coords
        )
        seen_ids: set[str] = set()
        rest_rows = []
        for row in by_rest.get(r.restaurant_id, []) + by_rest.get(branch_id, []):
            if row.review_id not in seen_ids:
                seen_ids.add(row.review_id)
                rest_rows.append(row)
        rev_summary = build_review_summary_from_records(
            rest_rows,
            restaurant_id=r.restaurant_id,
            menu_item_id=None,
            eval_time=max(engine.sim_clock, datetime.now(settings.timezone)),
        )
        enriched.append(
            _with_customer_catalogue_metadata(r).model_copy(
                update={
                    "live_pulse_score": pulse.live_pulse_score,
                    "review_tags": pulse.review_tags,
                    "review_summary": rev_summary,
                }
            )
        )
    return RestaurantsListResponse(restaurants=enriched, total=len(enriched))


@app.get("/restaurants/{restaurant_id}", response_model=RestaurantDetailResponse)
async def get_restaurant_detail(
    restaurant_id: str,
    include_demo_pulse: bool = Query(default=False),
) -> RestaurantDetailResponse:
    r = catalogue_service.get_restaurant(restaurant_id)
    if r is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Unknown restaurant_id: {restaurant_id}",
        )
    menu = catalogue_service.get_menu(r.restaurant_id, available_only=False)
    branch_id = build_restaurant_branch_id(
        restaurant_name=r.name, branch_hint=r.address, coords=r.coords
    )
    all_rows = await review_repository.list_all_reviews_for_summary(
        restaurant_id=r.restaurant_id,
        restaurant_branch_id=branch_id,
        verified_only=True,
        include_demo=include_demo_pulse,
    )
    rest_summary = build_review_summary_from_records(
        all_rows,
        restaurant_id=r.restaurant_id,
        menu_item_id=None,
        eval_time=max(engine.sim_clock, datetime.now(settings.timezone)),
    )
    by_item: dict[str, list[Any]] = {}
    for row in all_rows:
        if row.menu_item_id:
            by_item.setdefault(row.menu_item_id, []).append(row)
    enriched_menu = [
        item.model_copy(
            update={
                "review_summary": build_review_summary_from_records(
                    by_item.get(item.item_id, []),
                    restaurant_id=r.restaurant_id,
                    menu_item_id=item.item_id,
                    eval_time=max(engine.sim_clock, datetime.now(settings.timezone)),
                )
            }
        )
        for item in menu
    ]
    pulse = await _compute_restaurant_pulse_payload(
        restaurant_id=r.restaurant_id,
        restaurant_name=r.name,
        restaurant_address=r.address,
        coords=r.coords,
        include_demo=include_demo_pulse,
    )
    summary = _with_customer_catalogue_metadata(r).model_copy(
        update={
            "live_pulse_score": pulse.live_pulse_score,
            "review_tags": pulse.review_tags,
            "review_summary": rest_summary,
        }
    )
    return RestaurantDetailResponse(restaurant=summary, menu=enriched_menu, pulse=pulse)


@app.get("/restaurants/{restaurant_id}/menu", response_model=RestaurantMenuResponse)
async def get_restaurant_menu(
    restaurant_id: str,
    category: Optional[str] = Query(default=None, max_length=64),
    dietary_type: Optional[DietaryType] = Query(default=None),
    available_only: bool = Query(default=True),
) -> RestaurantMenuResponse:
    r = catalogue_service.get_restaurant(restaurant_id)
    if r is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Unknown restaurant_id: {restaurant_id}",
        )
    items = catalogue_service.get_menu(
        r.restaurant_id,
        category=category,
        dietary_type=dietary_type,
        available_only=available_only,
    )
    branch_id = build_restaurant_branch_id(
        restaurant_name=r.name, branch_hint=r.address, coords=r.coords
    )
    all_rows = await review_repository.list_all_reviews_for_summary(
        restaurant_id=r.restaurant_id,
        restaurant_branch_id=branch_id,
        verified_only=True,
        include_demo=False,
    )
    by_item: dict[str, list[Any]] = {}
    for row in all_rows:
        if row.menu_item_id:
            by_item.setdefault(row.menu_item_id, []).append(row)
    enriched_items = [
        item.model_copy(
            update={
                "review_summary": build_review_summary_from_records(
                    by_item.get(item.item_id, []),
                    restaurant_id=r.restaurant_id,
                    menu_item_id=item.item_id,
                    eval_time=max(engine.sim_clock, datetime.now(settings.timezone)),
                )
            }
        )
        for item in items
    ]
    return RestaurantMenuResponse(
        restaurant_id=r.restaurant_id,
        restaurant_name=r.name,
        items=enriched_items,
        total=len(enriched_items),
    )


@app.get("/categories", response_model=CategoriesListResponse)
async def list_categories(available_only: bool = Query(default=True)) -> CategoriesListResponse:
    cats = catalogue_service.list_categories(available_only=available_only)
    return CategoriesListResponse(categories=cats, total=len(cats))


@app.get("/search", response_model=SearchResponse)
async def search_catalogue(
    q: str = Query(default="", max_length=120),
    cuisine: Optional[str] = Query(default=None, max_length=64),
    category: Optional[str] = Query(default=None, max_length=64),
    available_only: bool = Query(default=True),
    dietary: Optional[DietaryType] = Query(default=None),
    max_price_inr: Optional[float] = Query(default=None, gt=0, le=100000),
) -> SearchResponse:
    restaurants, items = catalogue_service.search(
        q=q,
        cuisine=cuisine,
        category=category,
        available_only=available_only,
    )
    if dietary is not None or max_price_inr is not None:
        def matches(item):
            return (dietary is None or item.dietary_type == dietary) and (max_price_inr is None or item.price_inr <= max_price_inr)
        items = [item for item in items if matches(item)]
        restaurants = [restaurant for restaurant in restaurants if any(
            matches(item) for item in catalogue_service.get_menu(restaurant.restaurant_id, available_only=available_only)
        )]
    return SearchResponse(
        query=q.strip(),
        restaurants=[_with_customer_catalogue_metadata(r) for r in restaurants],
        items=items,
        total_restaurants=len(restaurants),
        total_items=len(items),
    )


@app.get("/locations", response_model=CampusLocationsResponse)
async def list_locations(
    zone_id: Optional[str] = Query(default=None, max_length=64),
) -> CampusLocationsResponse:
    locs = catalogue_service.list_locations(zone_id=zone_id)
    return CampusLocationsResponse(locations=locs, total=len(locs))


@app.post("/orders/{order_id}/cancel", response_model=CancelOrderResponse)
async def cancel_order(
    order_id: str,
    x_customer_session: Optional[str] = Header(default=None, alias="X-Customer-Session"),
    x_admin_key: Optional[str] = Header(default=None, alias="X-Admin-Key"),
) -> CancelOrderResponse:
    _enforce_order_cancellation_auth(order_id, x_customer_session, x_admin_key)
    try:
        order, _ = await engine.cancel_order(order_id)
    except NotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ConflictError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc

    await manager.broadcast(engine.get_snapshot())
    return CancelOrderResponse(
        success=True,
        order_id=order.order_id,
        state=order.state,
        cancelled_at=order.cancelled_dt.isoformat() if order.cancelled_dt else None,
        message=f"Cancelled scheduled order {order.order_id} and released slot reservations",
    )


@app.get("/orders", response_model=OrderListResponse)
async def list_orders(
    status_group: Optional[str] = Query(
        default="all", pattern="^(all|active|scheduled|completed|cancelled)$"
    ),
    state: Optional[OrderState] = Query(default=None),
) -> OrderListResponse:
    all_orders = list(engine.orders.values())
    counts = {
        "total": len(all_orders),
        "active": sum(
            1
            for o in all_orders
            if o.state
            in (
                OrderState.KOT_FIRED_PREPARING,
                OrderState.RIDER_WAITING_AT_RESTAURANT,
                OrderState.OUT_FOR_DELIVERY,
            )
        ),
        "scheduled": sum(1 for o in all_orders if o.state == OrderState.SCHEDULED_HOLD),
        "completed": sum(1 for o in all_orders if o.state == OrderState.DELIVERED),
        "cancelled": sum(1 for o in all_orders if o.state == OrderState.CANCELLED),
    }

    filtered = all_orders
    if state is not None:
        filtered = [o for o in filtered if o.state == state]
    elif status_group == "active":
        filtered = [
            o
            for o in filtered
            if o.state
            in (
                OrderState.KOT_FIRED_PREPARING,
                OrderState.RIDER_WAITING_AT_RESTAURANT,
                OrderState.OUT_FOR_DELIVERY,
            )
        ]
    elif status_group == "scheduled":
        filtered = [o for o in filtered if o.state == OrderState.SCHEDULED_HOLD]
    elif status_group == "completed":
        filtered = [o for o in filtered if o.state == OrderState.DELIVERED]
    elif status_group == "cancelled":
        filtered = [o for o in filtered if o.state == OrderState.CANCELLED]

    views = [_to_order_detail_view(o) for o in reversed(filtered)]
    return OrderListResponse(orders=views, total=len(views), counts=counts)


@app.get("/orders/{order_id}", response_model=OrderDetailView)
async def get_order_detail(order_id: str) -> OrderDetailView:
    rec = engine.orders.get(order_id)
    if rec is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Unknown order_id: {order_id}",
        )
    return _to_order_detail_view(rec)


@app.get("/restaurants/{restaurant_id}/pulse", response_model=RestaurantPulseResponse)
async def get_restaurant_pulse(
    restaurant_id: str,
    include_demo: bool = Query(default=False),
) -> RestaurantPulseResponse:
    r = catalogue_service.get_restaurant(restaurant_id)
    if r is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Unknown restaurant_id: {restaurant_id}",
        )
    return await _compute_restaurant_pulse_payload(
        restaurant_id=r.restaurant_id,
        restaurant_name=r.name,
        restaurant_address=r.address,
        coords=r.coords,
        include_demo=include_demo,
    )


@app.get("/pooling/eligible", response_model=EligiblePoolingResponse)
async def get_eligible_pooling_opportunities(
    restaurant_id: Optional[str] = Query(default=None, max_length=64),
    location_id: Optional[str] = Query(default=None, max_length=64),
) -> EligiblePoolingResponse:
    target_rest = catalogue_service.get_restaurant(restaurant_id) if restaurant_id else None
    if restaurant_id is not None and target_rest is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Unknown restaurant_id: {restaurant_id}",
        )
    target_loc = catalogue_service.get_location(location_id) if location_id else None
    if location_id is not None and target_loc is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Unknown location_id: {location_id}",
        )

    opportunities: list[EligiblePoolingOpportunity] = []
    eligible_count = 0
    cfg = ClusteringConfig()

    for rider in engine.riders.values():
        if rider.state == RiderState.IDLE or not rider.pooled_order_ids:
            continue
        batch = [
            engine.orders[oid]
            for oid in rider.pooled_order_ids
            if oid in engine.orders and engine.orders[oid].state != OrderState.DELIVERED
        ]
        if not batch:
            continue

        rem_cap = max(0, rider.carrying_capacity - len(batch))
        min_fresh = round(min(o.freshness_remaining_mins for o in batch), 2)
        zones = sorted({o.campus_zone_id or "ZONE_CAMPUS_GENERAL" for o in batch})
        pool_rec = engine.pool_manager.get_pool_for_rider(rider.rider_id)

        eligible = rem_cap > 0 and min_fresh >= 10.0
        reason = (
            f"{rem_cap} slot(s) open with min freshness {min_fresh}m"
            if eligible
            else ("Rider at max carrying capacity" if rem_cap == 0 else f"Tight freshness remaining ({min_fresh}m)")
        )

        if eligible and target_rest is not None and target_loc is not None:
            new_pt = ClusterOrderPoint(
                order_id="CANDIDATE",
                restaurant=target_rest.name,
                location=target_loc.gate_name,
                restaurant_coords=target_rest.coords,
                drop_coords=target_loc.coords,
            )
            existing_pts = [
                ClusterOrderPoint(
                    order_id=o.order_id,
                    restaurant=o.restaurant,
                    location=o.location,
                    restaurant_coords=o.route_coords[0],
                    drop_coords=o.route_coords[-1],
                )
                for o in batch
            ]
            matches = find_geographic_pool_candidates(new_pt, existing_pts, config=cfg)
            if not matches:
                eligible = False
                reason = "Outside campus gate/restaurant clustering radius"

        if eligible:
            eligible_count += 1

        opportunities.append(
            EligiblePoolingOpportunity(
                rider_id=rider.rider_id,
                pool_id=pool_rec.pool_id if pool_rec else None,
                rider_state=rider.state.value,
                current_order_ids=[o.order_id for o in batch],
                restaurants=sorted({o.restaurant for o in batch}),
                drop_locations=sorted({o.location for o in batch}),
                campus_zone_ids=zones,
                remaining_capacity=rem_cap,
                min_freshness_remaining_mins=min_fresh,
                eligible_for_pooling=eligible,
                reason=reason,
            )
        )

    return EligiblePoolingResponse(
        active_algorithm=engine.active_algorithm.value,
        opportunities=opportunities,
        total_eligible_riders=eligible_count,
    )


@app.get("/routing/graph/info")
async def get_routing_graph_info():
    from core.road_network import build_hyderabad_campus_road_network
    from models.routing import RoadGraphInfoResponse

    road_graph = build_hyderabad_campus_road_network()
    return RoadGraphInfoResponse(
        graph_version=road_graph.graph_version,
        node_count=len(road_graph.nodes),
        edge_count=road_graph.edge_count(),
        connected_components=road_graph.connected_components_count(),
        bounding_box=road_graph.bounding_box(),
        is_synthetic_fixture=True,
    )


@app.post("/routing/compute")
async def compute_phase3_route(payload: dict[str, Any], request: Request):
    await _authorize_operational_request(request, (Role.FLEET_OPERATOR, Role.ENGINEERING_ADMIN))
    from core.advanced_routing import (
        ALTIndex,
        RoutingObjective,
        TimeDependentProfile,
        alt_astar,
        bidirectional_astar,
        bidirectional_dijkstra,
        make_edge_cost_fn,
        yens_k_shortest_paths,
    )
    from core.graph_search import a_star, dijkstra, greedy_best_first_search
    from core.road_network import build_hyderabad_campus_road_network
    from models.routing import RouteAlternativeItem, RouteComputeRequest, RouteComputeResponse

    req = RouteComputeRequest.model_validate(payload)
    road_graph = build_hyderabad_campus_road_network()
    src_node, _ = road_graph.snap_coordinate(req.source.lat, req.source.lon)
    dst_node, _ = road_graph.snap_coordinate(req.destination.lat, req.destination.lon)

    objective = RoutingObjective(req.objective)
    profile = TimeDependentProfile() if req.departure_hour_ist is not None else None
    cost_fn = make_edge_cost_fn(
        objective, time_profile=profile, departure_hour_ist=req.departure_hour_ist
    )

    def _geom(edges) -> list[list[float]]:
        if not edges:
            return [[src_node.lat, src_node.lon]]
        pts = [[src_node.lat, src_node.lon]]
        for e in edges:
            n_to = road_graph.nodes[e.to_node]
            pts.append([n_to.lat, n_to.lon])
        return pts

    if req.algorithm == "YENS_K_SHORTEST":
        paths = yens_k_shortest_paths(
            road_graph, src_node.node_id, dst_node.node_id, k=req.k_alternatives, cost_fn=cost_fn
        )
        if not paths:
            return RouteComputeResponse(
                path_found=False,
                algorithm=req.algorithm,
                objective=req.objective,
                graph_version=road_graph.graph_version,
                snapped_source_node=src_node.node_id,
                snapped_destination_node=dst_node.node_id,
                route_distance_meters=0.0,
                estimated_travel_time_mins=0.0,
                objective_cost=0.0,
                route_geometry=[],
                node_path=[],
                alternatives=[],
                computation_time_ms=0.0,
                nodes_expanded=0,
                failure_reason="Destination unreachable",
            )
        best = paths[0]
        alts = [
            RouteAlternativeItem(
                rank=idx + 1,
                node_path=p.node_path,
                route_distance_meters=p.total_distance_meters,
                estimated_travel_time_mins=p.total_duration_mins,
                objective_cost=p.objective_cost,
                route_geometry=_geom(p.edges),
            )
            for idx, p in enumerate(paths)
        ]
        return RouteComputeResponse(
            path_found=True,
            algorithm=req.algorithm,
            objective=req.objective,
            graph_version=road_graph.graph_version,
            snapped_source_node=src_node.node_id,
            snapped_destination_node=dst_node.node_id,
            route_distance_meters=best.total_distance_meters,
            estimated_travel_time_mins=best.total_duration_mins,
            objective_cost=best.objective_cost,
            route_geometry=_geom(best.edges),
            node_path=best.node_path,
            alternatives=alts,
            computation_time_ms=best.execution_time_ms,
            nodes_expanded=best.nodes_explored,
        )

    if req.algorithm in ("DIJKSTRA", "A_STAR", "GBFS") and req.objective == "FASTEST_TIME" and req.departure_hour_ist is None:
        if req.algorithm == "DIJKSTRA":
            sr = dijkstra(road_graph, src_node.node_id, dst_node.node_id)
        elif req.algorithm == "A_STAR":
            sr = a_star(road_graph, src_node.node_id, dst_node.node_id)
        else:
            sr = greedy_best_first_search(road_graph, src_node.node_id, dst_node.node_id)
        return RouteComputeResponse(
            path_found=sr.path_found,
            algorithm=req.algorithm,
            objective=req.objective,
            graph_version=road_graph.graph_version,
            snapped_source_node=src_node.node_id,
            snapped_destination_node=dst_node.node_id,
            route_distance_meters=sr.total_distance_meters,
            estimated_travel_time_mins=sr.total_cost_mins,
            objective_cost=sr.total_cost_mins,
            route_geometry=_geom(sr.edges) if sr.path_found else [],
            node_path=sr.node_path,
            alternatives=[],
            computation_time_ms=sr.execution_time_ms,
            nodes_expanded=sr.nodes_explored,
            failure_reason=sr.failure_reason,
        )

    if req.algorithm == "BIDIRECTIONAL_DIJKSTRA" or req.algorithm == "DIJKSTRA":
        res = bidirectional_dijkstra(road_graph, src_node.node_id, dst_node.node_id, cost_fn=cost_fn)
    elif req.algorithm == "ALT":
        idx = ALTIndex(road_graph, num_landmarks=4, cost_fn=cost_fn)
        res = alt_astar(road_graph, idx, src_node.node_id, dst_node.node_id)
    else:
        res = bidirectional_astar(
            road_graph, src_node.node_id, dst_node.node_id, objective=objective, cost_fn=cost_fn
        )

    return RouteComputeResponse(
        path_found=res.path_found,
        algorithm=req.algorithm,
        objective=req.objective,
        graph_version=road_graph.graph_version,
        snapped_source_node=src_node.node_id,
        snapped_destination_node=dst_node.node_id,
        route_distance_meters=res.total_distance_meters,
        estimated_travel_time_mins=res.total_duration_mins,
        objective_cost=res.objective_cost,
        route_geometry=_geom(res.edges) if res.path_found else [],
        node_path=res.node_path,
        alternatives=[],
        computation_time_ms=res.execution_time_ms,
        nodes_expanded=res.nodes_explored,
        failure_reason=res.failure_reason,
    )


def _run_allocation_from_payload(payload: dict[str, Any]):
    from core.allocation import (
        AllocationOrder,
        AllocationProfileName,
        AllocationRider,
        AllocationStrategy,
        allocate_riders,
    )
    from core.road_network import build_hyderabad_campus_road_network
    from models.allocation import AllocationRequest

    req = AllocationRequest.model_validate(payload)
    riders = [
        AllocationRider(
            rider_id=r.rider_id,
            lat=r.lat,
            lon=r.lon,
            available=r.available,
            current_workload=r.current_workload,
            max_capacity=r.max_capacity,
            speed_kmh=r.speed_kmh,
            vehicle_category=r.vehicle_category,
        )
        for r in req.riders
    ]
    orders = [
        AllocationOrder(
            order_id=o.order_id,
            restaurant_lat=o.restaurant_lat,
            restaurant_lon=o.restaurant_lon,
            customer_lat=o.customer_lat,
            customer_lon=o.customer_lon,
            prep_remaining_mins=o.prep_remaining_mins,
            deadline_mins=o.deadline_mins,
            priority=o.priority,
            required_capacity=o.required_capacity,
            assignment_status=o.assignment_status,
            current_rider_id=o.current_rider_id,
        )
        for o in req.orders
    ]
    road_graph = build_hyderabad_campus_road_network() if req.use_road_graph else None
    res = allocate_riders(
        riders,
        orders,
        strategy=AllocationStrategy(req.strategy),
        profile_name=AllocationProfileName(req.profile),
        road_graph=road_graph,
    )
    return req, riders, orders, road_graph, res


def _to_allocation_response(res, *, batch_id: Optional[str] = None, persisted: bool = False):
    from models.allocation import (
        AllocationFairnessResponse,
        AllocationPairResponse,
        AllocationResponse,
    )

    return AllocationResponse(
        batch_id=batch_id,
        persisted=persisted,
        strategy=res.strategy,
        profile=res.profile,
        assignments=[
            AllocationPairResponse(
                rider_id=a.rider_id,
                order_id=a.order_id,
                total_cost=a.total_cost,
                pickup_travel_mins=a.pickup_travel_mins,
            )
            for a in res.assignments
        ],
        unassigned_order_ids=res.unassigned_order_ids,
        idle_rider_ids=res.idle_rider_ids,
        total_cost=res.total_cost,
        mean_cost=res.mean_cost,
        max_cost=res.max_cost,
        total_pickup_travel_mins=res.total_pickup_travel_mins,
        fairness=AllocationFairnessResponse(
            mean_workload=res.fairness.mean_workload,
            workload_variance=res.fairness.workload_variance,
            jains_fairness_index=res.fairness.jains_fairness_index,
            gini_coefficient=res.fairness.gini_coefficient,
            max_workload=res.fairness.max_workload,
            min_workload=res.fairness.min_workload,
        ),
        matrix_build_ms=res.matrix_build_ms,
        solver_ms=res.solver_ms,
        total_ms=res.total_ms,
    )


@app.post("/allocation/preview")
async def allocation_preview(payload: dict[str, Any]):
    _, _, _, _, res = _run_allocation_from_payload(payload)
    return _to_allocation_response(res, batch_id=None, persisted=False)


@app.post("/allocation/execute")
async def allocation_execute(payload: dict[str, Any], request: Request):
    await _authorize_operational_request(request, (Role.FLEET_OPERATOR, Role.ENGINEERING_ADMIN))
    from database.allocation_repository import AllocationRepository, DuplicateActiveAssignmentError

    _, _, _, _, res = _run_allocation_from_payload(payload)
    batch_id: Optional[str] = None
    persisted = False
    if pg_engine_manager is not None:
        repo = AllocationRepository()
        try:
            async with pg_engine_manager.session_factory() as session:
                batch_id = await repo.commit_batch(session, res)
            persisted = True
        except DuplicateActiveAssignmentError as exc:
            raise HTTPException(status_code=409, detail=str(exc)) from exc

    resp = _to_allocation_response(res, batch_id=batch_id, persisted=persisted)
    await manager.broadcast(
        {
            "type": "allocation_completed",
            "batch_id": batch_id,
            "persisted": persisted,
            "strategy": res.strategy,
            "assigned_count": len(res.assignments),
            "unassigned_count": len(res.unassigned_order_ids),
            "total_cost": res.total_cost,
        }
    )
    return resp


@app.post("/allocation/compare")
async def allocation_compare(payload: dict[str, Any]):
    from core.allocation import AllocationProfileName, AllocationStrategy, allocate_riders

    req, riders, orders, road_graph, _ = _run_allocation_from_payload(payload)
    comparisons = {}
    for strat in AllocationStrategy:
        res = allocate_riders(
            riders,
            orders,
            strategy=strat,
            profile_name=AllocationProfileName(req.profile),
            road_graph=road_graph,
        )
        comparisons[strat.value] = _to_allocation_response(res)
    return {"profile": req.profile, "strategies": comparisons}


@app.get("/allocation/history")
async def allocation_history(request: Request, limit: int = Query(default=20, ge=1, le=100)):
    await _authorize_operational_request(request, (Role.READ_ONLY_ANALYST, Role.FLEET_OPERATOR, Role.ENGINEERING_ADMIN))
    from database.allocation_repository import AllocationRepository

    if pg_engine_manager is None:
        return {"backend": "sqlite", "batches": []}
    repo = AllocationRepository()
    async with pg_engine_manager.session_factory() as session:
        batches = await repo.list_batches(session, limit=limit)
    return {"backend": "postgresql", "batches": batches}


def _run_batching_sync(payload: dict[str, Any]):
    from core.batching_vrp import BatchOrder, BatchRider, BatchingStrategy, optimize_batches
    from core.road_network import build_hyderabad_campus_road_network
    from models.batching import BatchOptimizeRequest

    req = BatchOptimizeRequest.model_validate(payload)
    riders = [
        BatchRider(
            rider_id=r.rider_id,
            lat=r.lat,
            lon=r.lon,
            available=r.available,
            vehicle_capacity=r.vehicle_capacity,
            speed_kmh=r.speed_kmh,
            max_route_duration_mins=r.max_route_duration_mins,
        )
        for r in req.riders
    ]
    orders = [
        BatchOrder(
            order_id=o.order_id,
            pickup_lat=o.pickup_lat,
            pickup_lon=o.pickup_lon,
            delivery_lat=o.delivery_lat,
            delivery_lon=o.delivery_lon,
            prep_ready_mins=o.prep_ready_mins,
            deadline_mins=o.deadline_mins,
            demand=o.demand,
            service_mins=o.service_mins,
            status=o.status,
            assigned_rider_id=o.assigned_rider_id,
        )
        for o in req.orders
    ]
    rg = build_hyderabad_campus_road_network() if req.use_road_graph else None
    res = optimize_batches(
        riders,
        orders,
        strategy=BatchingStrategy(req.strategy),
        max_orders_per_batch=req.max_orders_per_batch,
        time_limit_seconds=req.time_limit_seconds,
        road_graph=rg,
    )
    return res


def _serialize_batch_result(res, *, persisted: bool = False):
    return {
        "persisted": persisted,
        "strategy": res.strategy,
        "solver_status": res.solver_status,
        "approximate_haversine": res.approximate_haversine,
        "assigned_order_count": res.assigned_order_count,
        "unassigned_order_ids": res.unassigned_order_ids,
        "route_count": res.route_count,
        "avg_orders_per_route": res.avg_orders_per_route,
        "total_distance_meters": res.total_distance_meters,
        "total_duration_mins": res.total_duration_mins,
        "matrix_build_ms": res.matrix_build_ms,
        "clustering_ms": res.clustering_ms,
        "solver_ms": res.solver_ms,
        "total_ms": res.total_ms,
        "routes": [
            {
                "batch_id": rt.batch_id,
                "rider_id": rt.rider_id,
                "order_ids": rt.order_ids,
                "total_distance_meters": rt.total_distance_meters,
                "total_duration_mins": rt.total_duration_mins,
                "stops": [
                    {
                        "order_id": s.order_id,
                        "stop_type": s.stop_type,
                        "lat": s.lat,
                        "lon": s.lon,
                        "arrival_mins": s.arrival_mins,
                    }
                    for s in rt.stops
                ],
            }
            for rt in res.routes
        ],
    }


@app.post("/batching/cluster-preview")
async def batching_cluster_preview(payload: dict[str, Any]):
    from core.dbscan import ClusterableOrder, dbscan_cluster_orders
    from models.batching import ClusterPreviewRequest

    req = ClusterPreviewRequest.model_validate(payload)
    c_orders = [
        ClusterableOrder(o.order_id, o.pickup_lat, o.pickup_lon, o.delivery_lat, o.delivery_lon)
        for o in req.orders
    ]
    res = dbscan_cluster_orders(c_orders, eps_km=req.eps_km, min_samples=req.min_samples, mode=req.mode)
    return {
        "mode": res.mode,
        "eps_km": res.eps_km,
        "min_samples": res.min_samples,
        "clusters": [
            {
                "cluster_id": c.cluster_id,
                "order_ids": c.order_ids,
                "is_candidate_only": c.is_candidate_only,
                "centroid_pickup": [c.centroid_pickup_lat, c.centroid_pickup_lon],
                "centroid_delivery": [c.centroid_delivery_lat, c.centroid_delivery_lon],
            }
            for c in res.clusters
        ],
        "noise_order_ids": res.noise_order_ids,
    }


@app.post("/batching/preview")
async def batching_preview(payload: dict[str, Any]):
    res = await asyncio.to_thread(_run_batching_sync, payload)
    return _serialize_batch_result(res, persisted=False)


@app.post("/batching/execute")
async def batching_execute(payload: dict[str, Any], request: Request):
    await _authorize_operational_request(request, (Role.FLEET_OPERATOR, Role.ENGINEERING_ADMIN))
    from database.batching_repository import BatchingRepository, DuplicateBatchAssignmentError

    res = await asyncio.to_thread(_run_batching_sync, payload)
    persisted = False
    if pg_engine_manager is not None and res.routes:
        repo = BatchingRepository()
        try:
            async with pg_engine_manager.session_factory() as session:
                await repo.commit_routes(
                    session, res.routes, strategy=res.strategy, solver_ms=res.solver_ms
                )
            persisted = True
        except DuplicateBatchAssignmentError as exc:
            raise HTTPException(status_code=409, detail=str(exc)) from exc

    out = _serialize_batch_result(res, persisted=persisted)
    await manager.broadcast(
        {
            "type": "batch_optimized",
            "persisted": persisted,
            "strategy": res.strategy,
            "route_count": res.route_count,
            "assigned_order_count": res.assigned_order_count,
            "total_distance_meters": res.total_distance_meters,
        }
    )
    return out


@app.get("/batching/history")
async def batching_history(request: Request, limit: int = Query(default=20, ge=1, le=100)):
    await _authorize_operational_request(request, (Role.READ_ONLY_ANALYST, Role.FLEET_OPERATOR, Role.ENGINEERING_ADMIN))
    from database.batching_repository import BatchingRepository

    if pg_engine_manager is None:
        return {"backend": "sqlite", "batches": []}
    repo = BatchingRepository()
    async with pg_engine_manager.session_factory() as session:
        batches = await repo.list_batches(session, limit=limit)
    return {"backend": "postgresql", "batches": batches}


@app.get("/quality/profiles")
async def quality_profiles():
    from core.freshness_engine import FRESHNESS_MODEL_VERSION, QUALITY_PROFILES

    return {
        "model_version": FRESHNESS_MODEL_VERSION,
        "disclaimer": "Estimated simulation quality thresholds; not scientifically validated food-safety limits.",
        "profiles": {
            k: {
                "category": v.category,
                "deterioration_k_per_min": v.deterioration_k_per_min,
                "thermal_k_per_min": v.thermal_k_per_min,
                "initial_temp_c": v.initial_temp_c,
                "quality_threshold": v.quality_threshold,
                "default_packaging": v.default_packaging,
                "provenance": v.provenance,
                "is_food_safety_certified": v.is_food_safety_certified,
            }
            for k, v in QUALITY_PROFILES.items()
        },
    }


def _assess_from_payload(payload: dict[str, Any]):
    from core.freshness_engine import DecayModelType, assess_order_quality

    return assess_order_quality(
        order_id=str(payload.get("order_id", "preview")),
        category=str(payload.get("category", "DEFAULT")),
        post_ready_wait_mins=float(payload.get("post_ready_wait_mins", 0.0)),
        transit_mins=float(payload.get("transit_mins", 10.0)),
        packaging=payload.get("packaging"),
        model=DecayModelType(str(payload.get("model", "EXPONENTIAL"))),
        ambient_temp_c=payload.get("ambient_temp_c"),
        measured_temp_c=payload.get("measured_temp_c"),
    )


def _serialize_qa(qa, *, assessment_id: Optional[str] = None, persisted: bool = False):
    return {
        "assessment_id": assessment_id,
        "persisted": persisted,
        "order_id": qa.order_id,
        "category": qa.category,
        "model_type": qa.model_type,
        "model_version": qa.model_version,
        "provenance": qa.provenance,
        "packaging": qa.packaging,
        "post_ready_wait_mins": qa.post_ready_wait_mins,
        "transit_mins": qa.transit_mins,
        "total_elapsed_mins": qa.total_elapsed_mins,
        "quality_at_pickup": qa.quality_at_pickup,
        "quality_at_delivery": qa.quality_at_delivery,
        "quality_loss": qa.quality_loss,
        "quality_threshold": qa.quality_threshold,
        "threshold_violated": qa.threshold_violated,
        "remaining_quality_budget_mins": qa.remaining_quality_budget_mins,
        "risk_level": qa.risk_level.value,
        "estimated_temp_c": qa.estimated_temp_c,
        "temp_is_simulated": qa.temp_is_simulated,
        "sensitivity_low_k_score": qa.sensitivity_low_k_score,
        "sensitivity_high_k_score": qa.sensitivity_high_k_score,
    }


@app.post("/quality/assess-preview")
async def quality_assess_preview(payload: dict[str, Any]):
    try:
        qa = _assess_from_payload(payload)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return _serialize_qa(qa, persisted=False)


@app.post("/quality/assess-execute")
async def quality_assess_execute(payload: dict[str, Any], request: Request):
    await _authorize_operational_request(request, (Role.FLEET_OPERATOR, Role.ENGINEERING_ADMIN))
    from database.quality_repository import QualityRepository

    try:
        qa = _assess_from_payload(payload)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    assessment_id: Optional[str] = None
    persisted = False
    if pg_engine_manager is not None:
        repo = QualityRepository()
        async with pg_engine_manager.session_factory() as session:
            assessment_id = await repo.save_assessment(session, qa)
        persisted = True

    await manager.broadcast(
        {
            "type": "quality_assessment_updated",
            "order_id": qa.order_id,
            "quality_at_delivery": qa.quality_at_delivery,
            "risk_level": qa.risk_level.value,
            "threshold_violated": qa.threshold_violated,
            "persisted": persisted,
        }
    )
    return _serialize_qa(qa, assessment_id=assessment_id, persisted=persisted)


@app.post("/quality/sync-prep")
async def quality_sync_prep(payload: dict[str, Any]):
    from core.freshness_engine import synchronize_preparation

    rec = synchronize_preparation(
        order_id=str(payload.get("order_id", "preview")),
        estimated_kpt_mins=float(payload.get("estimated_kpt_mins", 10.0)),
        rider_eta_mins=float(payload.get("rider_eta_mins", 10.0)),
    )
    return {
        "order_id": rec.order_id,
        "estimated_kpt_mins": rec.estimated_kpt_mins,
        "rider_eta_mins": rec.rider_eta_mins,
        "recommended_kot_delay_mins": rec.recommended_kot_delay_mins,
        "expected_rider_wait_mins": rec.expected_rider_wait_mins,
        "sync_status": rec.sync_status,
    }


@app.get("/quality/history")
async def quality_history(limit: int = Query(default=20, ge=1, le=100)):
    from database.quality_repository import QualityRepository

    if pg_engine_manager is None:
        return {"backend": "sqlite", "assessments": []}
    repo = QualityRepository()
    async with pg_engine_manager.session_factory() as session:
        rows = await repo.list_assessments(session, limit=limit)
    return {"backend": "postgresql", "assessments": rows}


@app.websocket("/ws/simulation")
async def websocket_simulation(websocket: WebSocket) -> None:
    origin = websocket.headers.get("origin")
    if origin is not None and origin not in settings.frontend_origins:
        logger.warning("Rejected WebSocket connection from unauthorized origin: %s", origin)
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    ws_token = websocket.query_params.get("token")
    if not ws_token:
        auth_hdr = websocket.headers.get("authorization", "")
        if auth_hdr.lower().startswith("bearer "):
            ws_token = auth_hdr.split(" ", 1)[1].strip()
    if ws_token:
        try:
            ctx = auth_service.verify_access_token(ws_token)
            if ctx.role in (Role.CUSTOMER, Role.DELIVERY_PARTNER):
                await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
                return
        except HTTPException:
            await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
            return
    elif settings.auth_enforced:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    if not await manager.connect(websocket, engine.get_snapshot()):
        return
    try:
        while True:
            message = await websocket.receive_text()
            if len(message.encode("utf-8")) > settings.ws_max_message_bytes:
                await manager.send(websocket, {"type": "error", "detail": "Message exceeds maximum allowed bytes"})
                await websocket.close(code=status.WS_1009_MESSAGE_TOO_BIG)
                break
            if message.strip().upper() == "RESET":
                ws_admin_key = websocket.headers.get("x-admin-key") or websocket.query_params.get("admin_key")
                try:
                    _enforce_chaos_guard(ws_admin_key)
                except HTTPException as exc:
                    if not await manager.send(websocket, {"type": "error", "detail": exc.detail}):
                        break
                    continue
                _idempotency_cache.clear()
                await engine.reset()
                await manager.broadcast(engine.get_snapshot())
    except WebSocketDisconnect:
        pass
    except Exception:
        logger.exception("Simulation WebSocket failed")
    finally:
        manager.disconnect(websocket)

from checkout import BeforeDispatchUnavailable, routes
app.include_router(routes(engine, catalogue_service, _ground_and_create_order, cancel_order, create_order_review, settings))


# ---------------------------------------------------------------------------
# Phase 7: Predictive ML, Intelligent ETA & Model Monitoring Endpoints
# ---------------------------------------------------------------------------
from pydantic import BaseModel as _PydanticBaseModel, Field as _PydanticField


class MLPredictETARequest(_PydanticBaseModel):
    order_id: Optional[str] = None
    mode: str = _PydanticField(default="AUTO", pattern="^(AUTO|RULE_BASED|RANDOM_FOREST|XGBOOST)$")
    road_distance_km: float = _PydanticField(default=2.5, ge=0.0, le=100.0)
    rider_to_rest_km: float = _PydanticField(default=1.0, ge=0.0, le=50.0)
    baseline_routing_eta_mins: float = _PydanticField(default=10.0, ge=0.0, le=180.0)
    estimated_prep_mins: float = _PydanticField(default=10.0, ge=0.0, le=120.0)
    restaurant_hist_prep_std: float = _PydanticField(default=2.0, ge=0.0, le=30.0)
    rider_avg_speed_kmh: float = _PydanticField(default=22.0, ge=1.0, le=80.0)
    traffic_multiplier: float = _PydanticField(default=1.1, ge=0.5, le=5.0)
    hour_of_day: float = _PydanticField(default=13.0, ge=0.0, le=23.0)
    day_of_week: float = _PydanticField(default=2.0, ge=0.0, le=6.0)
    is_weekend: float = _PydanticField(default=0.0, ge=0.0, le=1.0)
    is_peak_hour: float = _PydanticField(default=1.0, ge=0.0, le=1.0)
    batch_size: float = _PydanticField(default=1.0, ge=1.0, le=10.0)
    route_stop_count: float = _PydanticField(default=2.0, ge=2.0, le=20.0)
    estimated_detour_km: float = _PydanticField(default=0.0, ge=0.0, le=50.0)
    rider_active_load: float = _PydanticField(default=0.0, ge=0.0, le=10.0)
    quoted_sla_mins: float = _PydanticField(default=26.0, ge=1.0, le=240.0)
    vehicle_type: str = "BIKE"
    weather_condition: str = "CLEAR"
    food_category: str = "BIRYANI"
    persist: bool = True


class MLPredictBatchRequest(_PydanticBaseModel):
    mode: str = _PydanticField(default="AUTO", pattern="^(AUTO|RULE_BASED|RANDOM_FOREST|XGBOOST)$")
    items: list[MLPredictETARequest] = _PydanticField(..., min_length=1, max_length=200)


@app.post("/ml/predict-eta")
async def ml_predict_eta(req: MLPredictETARequest, request: Request):
    await _authorize_operational_request(request, (Role.FLEET_OPERATOR, Role.ENGINEERING_ADMIN))
    from dataclasses import asdict
    from core.ml_inference import ETAPredictionMode, ml_inference_service
    from database.ml_repository import MLRepository

    feat = req.model_dump(exclude={"order_id", "mode", "persist"})
    mode = ETAPredictionMode(req.mode)
    model_ver = str(ml_inference_service.health_summary().get("model_version") or "v1")
    cache_k = None
    if not req.persist and redis_service.enabled:
        cache_k = redis_service.cache_key("eta", model_ver, {"mode": req.mode, **feat})
        cached = await redis_service.get_json(cache_k)
        if cached is not None:
            return {**cached, "order_id": req.order_id, "cache_hit": True}

    async with _ml_semaphore:
        res = await asyncio.to_thread(ml_inference_service.predict_single, feat, mode=mode)
    out = asdict(res)
    out["order_id"] = req.order_id
    out["persisted"] = False
    out["cache_hit"] = False
    if cache_k is not None:
        to_cache = {k: v for k, v in out.items() if k != "order_id"}
        await redis_service.set_json(cache_k, to_cache, ttl_seconds=settings.redis_cache_ttl_seconds)

    if req.persist and pg_engine_manager is not None:
        repo = MLRepository(pg_engine_manager.engine)
        log_id = await repo.log_prediction(
            order_id=req.order_id,
            model_version=res.model_version,
            prediction_source=res.prediction_source,
            predicted_eta_mins=res.predicted_eta_mins,
            eta_lower_mins=res.eta_lower_mins,
            eta_upper_mins=res.eta_upper_mins,
            predicted_prep_mins=res.predicted_prep_mins,
            delay_risk_prob=res.delay_risk_prob,
            delay_risk_label=res.delay_risk_label,
            rule_based_eta_mins=res.rule_based_eta_mins,
            fallback_used=res.fallback_used,
            latency_ms=res.latency_ms,
            is_synthetic_trained=res.is_synthetic_trained,
        )
        out["persisted"] = True
        out["prediction_log_id"] = log_id
    return out


@app.post("/ml/predict-batch")
async def ml_predict_batch(req: MLPredictBatchRequest):
    from dataclasses import asdict
    from core.ml_inference import ETAPredictionMode, ml_inference_service

    mode = ETAPredictionMode(req.mode)
    feats = [item.model_dump(exclude={"order_id", "mode", "persist"}) for item in req.items]
    results = await asyncio.to_thread(ml_inference_service.predict_batch, feats, mode=mode)
    return {
        "count": len(results),
        "predictions": [
            {**asdict(r), "order_id": item.order_id}
            for r, item in zip(results, req.items)
        ],
    }


@app.post("/ml/predict-prep")
async def ml_predict_prep(req: MLPredictETARequest):
    from core.ml_inference import ETAPredictionMode, ml_inference_service

    feat = req.model_dump(exclude={"order_id", "mode", "persist"})
    res = await asyncio.to_thread(ml_inference_service.predict_single, feat, mode=ETAPredictionMode(req.mode))
    return {
        "order_id": req.order_id,
        "predicted_prep_mins": res.predicted_prep_mins,
        "baseline_estimated_prep_mins": req.estimated_prep_mins,
        "model_version": res.model_version,
        "is_synthetic_trained": res.is_synthetic_trained,
        "fallback_used": res.fallback_used,
    }


@app.post("/ml/predict-delay-risk")
async def ml_predict_delay_risk(req: MLPredictETARequest):
    from core.ml_inference import ETAPredictionMode, ml_inference_service

    feat = req.model_dump(exclude={"order_id", "mode", "persist"})
    res = await asyncio.to_thread(ml_inference_service.predict_single, feat, mode=ETAPredictionMode(req.mode))
    return {
        "order_id": req.order_id,
        "delay_risk_prob": res.delay_risk_prob,
        "delay_risk_label": res.delay_risk_label,
        "predicted_eta_mins": res.predicted_eta_mins,
        "quoted_sla_mins": req.quoted_sla_mins,
        "model_version": res.model_version,
        "is_synthetic_trained": res.is_synthetic_trained,
    }


@app.get("/ml/models")
async def ml_models_info():
    from core.ml_inference import ml_inference_service
    from database.ml_repository import MLRepository

    ml_inference_service.load()
    db_models = []
    if pg_engine_manager is not None:
        repo = MLRepository(pg_engine_manager.engine)
        db_models = await repo.list_models()
    return {
        "active_registry": {
            "version": ml_inference_service._registry.get("version"),
            "dataset_version": ml_inference_service._registry.get("dataset_version"),
            "dataset_provenance": ml_inference_service._registry.get("dataset_provenance"),
            "is_synthetic": ml_inference_service._registry.get("is_synthetic", True),
            "selected_eta_algorithm": ml_inference_service._registry.get("selected_eta_algorithm"),
            "top_feature_importance": ml_inference_service._registry.get("top_feature_importance", []),
        },
        "db_registered_models": db_models,
    }


@app.get("/ml/models/comparison")
async def ml_models_comparison():
    from core.ml_inference import ml_inference_service

    ml_inference_service.load()
    metrics = ml_inference_service._registry.get("metrics", {})
    return {
        "is_synthetic_trained": True,
        "eta_regression": metrics.get("eta_regression", {}),
        "prep_regression": metrics.get("prep_regression", {}),
        "delay_classification": metrics.get("delay_classification", {}),
    }


@app.get("/ml/predictions/history")
async def ml_predictions_history(request: Request, limit: int = Query(default=25, ge=1, le=200)):
    await _authorize_operational_request(request, (Role.READ_ONLY_ANALYST, Role.FLEET_OPERATOR, Role.ENGINEERING_ADMIN))
    from database.ml_repository import MLRepository

    if pg_engine_manager is None:
        return {"backend": "sqlite", "predictions": []}
    repo = MLRepository(pg_engine_manager.engine)
    rows = await repo.list_predictions(limit=limit)
    return {"backend": "postgresql", "predictions": rows}


@app.get("/ml/health")
async def ml_health():
    from core.ml_inference import ml_inference_service

    return ml_inference_service.health_summary()


# ---------------------------------------------------------------------------
# Phase 8: Discrete-Event Simulation (DES) & Logistics Digital Twin APIs
# ---------------------------------------------------------------------------
_DES_SEMAPHORE = asyncio.Semaphore(2)
_ACTIVE_DES_SIMS: dict[str, Any] = {}


class DESRunRequest(_PydanticBaseModel):
    scenario_id: str = "small_campus"
    strategy: str = "STRATEGY_F_INTEGRATED_ML"
    seed: Optional[int] = _PydanticField(default=None, ge=0, le=1_000_000)
    duration_mins: Optional[float] = _PydanticField(default=None, ge=5.0, le=240.0)
    speed_multiplier: float = _PydanticField(default=1.0, ge=0.1, le=100.0)
    persist: bool = True


class DESCompareRequest(_PydanticBaseModel):
    scenario_id: str = "small_campus"
    strategies: list[str] = _PydanticField(
        default_factory=lambda: ["BASELINE_A_FIRST_AVAILABLE", "STRATEGY_F_INTEGRATED_ML", "STRATEGY_G_ADAPTIVE"],
        min_length=1,
        max_length=7,
    )
    seeds: list[int] = _PydanticField(default_factory=lambda: [101, 102, 103], min_length=1, max_length=10)


@app.get("/des/scenarios")
async def des_list_scenarios():
    from dataclasses import asdict
    from core.des_simulator import SCENARIO_LIBRARY

    return {"scenarios": [asdict(s) for s in SCENARIO_LIBRARY.values()]}


@app.post("/des/run")
async def des_run_simulation(req: DESRunRequest, request: Request):
    await _authorize_operational_request(request, (Role.FLEET_OPERATOR, Role.ENGINEERING_ADMIN))
    from dataclasses import asdict
    import uuid
    from core.des_simulator import (
        SCENARIO_LIBRARY,
        DiscreteEventSimulator,
        DispatchStrategy,
        ScenarioConfig,
    )
    from database.des_repository import DESRepository

    if req.scenario_id not in SCENARIO_LIBRARY:
        raise HTTPException(status_code=404, detail=f"Unknown scenario_id: {req.scenario_id}")
    try:
        strat = DispatchStrategy(req.strategy)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=f"Invalid strategy: {req.strategy}") from exc

    base_cfg = SCENARIO_LIBRARY[req.scenario_id]
    cfg_dict = asdict(base_cfg)
    if req.seed is not None:
        cfg_dict["seed"] = req.seed
    if req.duration_mins is not None:
        cfg_dict["duration_mins"] = req.duration_mins
    cfg = ScenarioConfig(**cfg_dict)

    async with _DES_SEMAPHORE:
        def _exec():
            sim = DiscreteEventSimulator(cfg, strategy=strat, record_events=True)
            metrics = sim.run()
            return metrics, sim.event_log

        metrics, events = await asyncio.to_thread(_exec)

    run_id = f"des_{uuid.uuid4().hex[:12]}"
    persisted = False
    if req.persist and pg_engine_manager is not None:
        repo = DESRepository(pg_engine_manager.engine)
        await repo.save_run(
            run_id=run_id,
            scenario_id=cfg.scenario_id,
            strategy=strat.value,
            seed=cfg.seed,
            config=cfg_dict,
            metrics=metrics,
            events=events,
        )
        persisted = True

    await manager.broadcast(
        {"type": "des_simulation_completed", "run_id": run_id, "scenario_id": cfg.scenario_id, "strategy": strat.value, "metrics": metrics}
    )
    return {"run_id": run_id, "persisted": persisted, "is_synthetic": True, "metrics": metrics}


@app.post("/des/compare")
async def des_compare_strategies(req: DESCompareRequest, request: Request):
    await _authorize_operational_request(request, (Role.FLEET_OPERATOR, Role.ENGINEERING_ADMIN))
    from core.des_simulator import SCENARIO_LIBRARY, DispatchStrategy, run_monte_carlo_comparison

    if req.scenario_id not in SCENARIO_LIBRARY:
        raise HTTPException(status_code=404, detail=f"Unknown scenario_id: {req.scenario_id}")
    try:
        strats = [DispatchStrategy(s) for s in req.strategies]
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    async with _DES_SEMAPHORE:
        res = await asyncio.to_thread(run_monte_carlo_comparison, req.scenario_id, strats, seeds=req.seeds)
    res["is_synthetic"] = True
    return res


@app.get("/des/runs")
async def des_list_runs(request: Request, limit: int = Query(default=20, ge=1, le=100)):
    await _authorize_operational_request(request, (Role.READ_ONLY_ANALYST, Role.FLEET_OPERATOR, Role.ENGINEERING_ADMIN))
    from database.des_repository import DESRepository

    if pg_engine_manager is None:
        return {"backend": "sqlite", "runs": []}
    repo = DESRepository(pg_engine_manager.engine)
    return {"backend": "postgresql", "runs": await repo.list_runs(limit=limit)}


@app.get("/des/runs/{run_id}")
async def des_get_run(run_id: str, request: Request):
    await _authorize_operational_request(request, (Role.READ_ONLY_ANALYST, Role.FLEET_OPERATOR, Role.ENGINEERING_ADMIN))
    from database.des_repository import DESRepository

    if pg_engine_manager is None:
        raise HTTPException(status_code=503, detail="PostgreSQL backend is required for DES run retrieval")
    repo = DESRepository(pg_engine_manager.engine)
    row = await repo.get_run(run_id)
    if row is None:
        raise HTTPException(status_code=404, detail=f"Unknown run_id: {run_id}")
    return row


@app.get("/des/runs/{run_id}/replay")
async def des_replay_run(
    run_id: str,
    request: Request,
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=500, ge=1, le=5000),
):
    await _authorize_operational_request(request, (Role.READ_ONLY_ANALYST, Role.FLEET_OPERATOR, Role.ENGINEERING_ADMIN))
    from database.des_repository import DESRepository

    if pg_engine_manager is None:
        raise HTTPException(status_code=503, detail="PostgreSQL backend is required for DES replay")
    repo = DESRepository(pg_engine_manager.engine)
    events, total_events = await repo.get_replay_events(run_id, offset=offset, limit=limit)
    return {
        "run_id": run_id,
        "total_events": total_events,
        "offset": offset,
        "limit": limit,
        "event_count": len(events),
        "has_more": (offset + len(events)) < total_events,
        "events": events,
    }


@app.get("/des/health")
async def des_system_health():
    from core.ml_inference import ml_inference_service

    pg_ok = False
    if pg_engine_manager is not None:
        try:
            async with pg_engine_manager.engine.connect() as conn:
                await conn.exec_driver_sql("SELECT 1")
            pg_ok = True
        except Exception:
            pg_ok = False

    redis_ok = await redis_service.ping() if redis_service.enabled else False
    return {
        "api_status": "ok",
        "replica_id": settings.replica_id,
        "uptime_seconds": round(time.time() - metrics_registry.start_time, 2),
        "database_backend": "postgresql" if pg_engine_manager is not None else "sqlite",
        "postgres_connected": pg_ok,
        "redis_enabled": redis_service.enabled,
        "redis_connected": redis_ok,
        "cache_hits": redis_service.cache_hits,
        "cache_misses": redis_service.cache_misses,
        "cache_errors": redis_service.cache_errors,
        "pubsub_published": redis_service.pubsub_published,
        "rate_limiter_distributed": getattr(rate_limiter, "is_distributed", False),
        "rate_limit_outage_fallbacks": getattr(rate_limiter, "outage_fallback_count", 0),
        "ml": ml_inference_service.health_summary(),
        "websocket_clients": len(getattr(manager, "active_connections", [])),
        "active_des_runs": len(_ACTIVE_DES_SIMS),
        "observability": metrics_registry.summary_dict(),
        "grafana_url": settings.grafana_url,
    }


@app.post("/des/start")
async def des_start_background_simulation(req: DESRunRequest, request: Request):
    await _authorize_operational_request(request, (Role.FLEET_OPERATOR, Role.ENGINEERING_ADMIN))
    from dataclasses import asdict
    import uuid
    from core.des_simulator import SCENARIO_LIBRARY, DiscreteEventSimulator, DispatchStrategy, ScenarioConfig, SimLifecycleState
    from database.des_repository import DESRepository

    if req.scenario_id not in SCENARIO_LIBRARY:
        raise HTTPException(status_code=404, detail=f"Unknown scenario_id: {req.scenario_id}")
    try:
        strat = DispatchStrategy(req.strategy)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=f"Invalid strategy: {req.strategy}") from exc

    base_cfg = SCENARIO_LIBRARY[req.scenario_id]
    cfg_dict = asdict(base_cfg)
    if req.seed is not None:
        cfg_dict["seed"] = req.seed
    if req.duration_mins is not None:
        cfg_dict["duration_mins"] = req.duration_mins
    cfg = ScenarioConfig(**cfg_dict)

    run_id = f"des_{uuid.uuid4().hex[:12]}"
    reg = await sim_coordinator.register_job(
        run_id=run_id,
        scenario_id=cfg.scenario_id,
        strategy=strat.value,
        seed=cfg.seed,
        status="RUNNING",
        idempotency_key=request.headers.get("idempotency-key"),
    )
    if reg.get("deduplicated"):
        return {
            "run_id": reg["run_id"],
            "owner_replica": reg["owner_replica"],
            "deduplicated": True,
            "status": {"lifecycle_state": reg["status"]},
        }

    sim = DiscreteEventSimulator(cfg, strategy=strat, record_events=True, speed_multiplier=req.speed_multiplier)
    sim.initialize_once()
    _ACTIVE_DES_SIMS[run_id] = sim

    async def _bg_runner() -> None:
        try:
            await manager.broadcast({"type": "des_simulation_started", "run_id": run_id, "scenario_id": cfg.scenario_id, "strategy": strat.value})
            while sim.lifecycle_state not in (SimLifecycleState.COMPLETED, SimLifecycleState.STOPPED, SimLifecycleState.CANCELLED):
                if sim.lifecycle_state == SimLifecycleState.PAUSED:
                    await asyncio.sleep(0.1)
                    continue
                await asyncio.to_thread(sim.step_batch, 40)
                await manager.broadcast({"type": "des_simulation_progress", "run_id": run_id, **sim.status_snapshot()})
                await asyncio.sleep(max(0.01, 0.05 / sim.speed_multiplier))
            if sim.lifecycle_state == SimLifecycleState.COMPLETED and req.persist and pg_engine_manager is not None:
                metrics = sim.compute_metrics()
                repo = DESRepository(pg_engine_manager.engine)
                await repo.save_run(
                    run_id=run_id,
                    scenario_id=cfg.scenario_id,
                    strategy=strat.value,
                    seed=cfg.seed,
                    config=cfg_dict,
                    metrics=metrics,
                    events=sim.event_log,
                )
            await sim_coordinator.update_status(run_id, sim.lifecycle_state.value)
            await manager.broadcast({"type": "des_simulation_completed", "run_id": run_id, **sim.status_snapshot()})
        except Exception as exc:
            sim.lifecycle_state = SimLifecycleState.FAILED
            await sim_coordinator.update_status(run_id, SimLifecycleState.FAILED.value)
            await manager.broadcast({"type": "des_simulation_failed", "run_id": run_id, "error": str(exc)})

    asyncio.create_task(_bg_runner())
    return {"run_id": run_id, "owner_replica": settings.replica_id, "status": sim.status_snapshot()}


async def _apply_local_sim_command(run_id: str, command: str) -> Optional[dict[str, Any]]:
    sim = _ACTIVE_DES_SIMS.pop(run_id, None) if command == "cancel" else _ACTIVE_DES_SIMS.get(run_id)
    if sim is None:
        return None
    if command == "pause":
        sim.pause()
        ev_type = "des_simulation_paused"
    elif command == "resume":
        sim.resume()
        ev_type = "des_simulation_resumed"
    elif command == "stop":
        sim.stop()
        ev_type = "des_simulation_stopped"
    elif command == "cancel":
        sim.cancel()
        ev_type = "des_simulation_cancelled"
    else:
        return None
    snap = sim.status_snapshot()
    await sim_coordinator.update_status(run_id, sim.lifecycle_state.value)
    await manager.broadcast({"type": ev_type, "run_id": run_id, **snap})
    return {"run_id": run_id, "executed_by": settings.replica_id, **snap}


async def _sim_ctrl_listener_loop() -> None:
    if not redis_service.enabled or redis_service.client is None:
        return
    import json as _json

    channel = redis_service.key("events", "sim_ctrl")
    while True:
        pubsub = redis_service.client.pubsub()
        try:
            await pubsub.subscribe(channel)
            async for msg in pubsub.listen():
                if msg.get("type") != "message":
                    continue
                try:
                    data = _json.loads(msg["data"])
                except Exception:
                    continue
                rid = str(data.get("run_id") or "")
                cmd = str(data.get("command") or "")
                cid = str(data.get("cmd_id") or "")
                if rid in _ACTIVE_DES_SIMS:
                    res = await _apply_local_sim_command(rid, cmd)
                    if res is not None and cid:
                        await sim_coordinator.write_command_ack(rid, cid, res)
        except asyncio.CancelledError:
            break
        except Exception:
            await asyncio.sleep(1.0)
        finally:
            with suppress(Exception):
                await pubsub.aclose()


async def _execute_or_forward_sim_command(run_id: str, command: str) -> dict[str, Any]:
    local_res = await _apply_local_sim_command(run_id, command)
    if local_res is not None:
        return local_res
    coord = await sim_coordinator.get_status(run_id)
    if coord is None:
        raise HTTPException(status_code=404, detail=f"No active simulation for run_id: {run_id}")
    ack = await sim_coordinator.send_lifecycle_command(run_id, command, timeout_seconds=3.0)
    if ack is None:
        raise HTTPException(status_code=504, detail=f"Simulation owner replica did not acknowledge '{command}' for {run_id}")
    return {"cross_instance": True, **ack}


@app.get("/des/runs/{run_id}/status")
async def des_run_status(run_id: str, request: Request):
    await _authorize_operational_request(request, (Role.READ_ONLY_ANALYST, Role.FLEET_OPERATOR, Role.ENGINEERING_ADMIN))
    sim = _ACTIVE_DES_SIMS.get(run_id)
    if sim is not None:
        return {"run_id": run_id, "owner_replica": settings.replica_id, **sim.status_snapshot()}
    coord = await sim_coordinator.get_status(run_id)
    if coord is not None:
        return {"run_id": run_id, "cross_instance": True, **coord}
    raise HTTPException(status_code=404, detail=f"No active simulation for run_id: {run_id}")


@app.post("/des/runs/{run_id}/pause")
async def des_pause_run(run_id: str, request: Request):
    await _authorize_operational_request(request, (Role.FLEET_OPERATOR, Role.ENGINEERING_ADMIN))
    return await _execute_or_forward_sim_command(run_id, "pause")


@app.post("/des/runs/{run_id}/resume")
async def des_resume_run(run_id: str, request: Request):
    await _authorize_operational_request(request, (Role.FLEET_OPERATOR, Role.ENGINEERING_ADMIN))
    return await _execute_or_forward_sim_command(run_id, "resume")


@app.post("/des/runs/{run_id}/stop")
async def des_stop_run(run_id: str, request: Request):
    await _authorize_operational_request(request, (Role.FLEET_OPERATOR, Role.ENGINEERING_ADMIN))
    return await _execute_or_forward_sim_command(run_id, "stop")


@app.post("/des/runs/{run_id}/cancel")
async def des_cancel_run(run_id: str, request: Request):
    await _authorize_operational_request(request, (Role.FLEET_OPERATOR, Role.ENGINEERING_ADMIN))
    return await _execute_or_forward_sim_command(run_id, "cancel")


@app.get("/des/benchmarks")
async def des_phase10_benchmarks(request: Request):
    await _authorize_operational_request(request, (Role.READ_ONLY_ANALYST, Role.FLEET_OPERATOR, Role.ENGINEERING_ADMIN))
    import json
    from pathlib import Path

    summary_path = Path(__file__).resolve().parent.parent / "docs" / "zestflow3" / "phase10" / "results" / "phase10_summary.json"
    if not summary_path.exists():
        return {"available": False, "summary": None}
    return {"available": True, "summary": json.loads(summary_path.read_text(encoding="utf-8"))}


# ---------------------------------------------------------------------------
# Phase 11A: Authentication, RBAC, and Observability Endpoints
# ---------------------------------------------------------------------------
from fastapi import Depends as _FastAPIDepends
from fastapi.responses import PlainTextResponse as _PlainTextResponse


class AuthLoginRequest(_PydanticBaseModel):
    email: str = _PydanticField(..., min_length=3, max_length=255)
    password: str = _PydanticField(..., min_length=1, max_length=255)


class AuthRefreshRequest(_PydanticBaseModel):
    refresh_token: str = _PydanticField(..., min_length=10, max_length=4096)


class AuthLogoutRequest(_PydanticBaseModel):
    refresh_token: Optional[str] = _PydanticField(default=None, max_length=4096)


@app.post("/auth/login")
async def auth_login(payload: AuthLoginRequest):
    return await auth_service.authenticate_async(payload.email, payload.password, pg_engine_manager, auth_repo)


@app.post("/auth/refresh")
async def auth_refresh(payload: AuthRefreshRequest):
    return await auth_service.refresh_async(payload.refresh_token, pg_engine_manager, auth_repo)


@app.post("/auth/logout")
async def auth_logout(
    payload: AuthLogoutRequest = AuthLogoutRequest(),
    authorization: Optional[str] = Header(default=None),
):
    access_tok = None
    if authorization and authorization.lower().startswith("bearer "):
        access_tok = authorization.split(" ", 1)[1].strip()
    await auth_service.logout_async(
        access_token=access_tok,
        refresh_token=payload.refresh_token,
        pg_engine_manager=pg_engine_manager,
        auth_repo=auth_repo,
    )
    return {"status": "logged_out"}


@app.get("/auth/me")
async def auth_me(authorization: Optional[str] = Header(default=None)):
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required")
    tok = authorization.split(" ", 1)[1].strip()
    ctx = await auth_service.verify_access_token_async(tok, pg_engine_manager, auth_repo)
    return {
        "user_id": ctx.user_id,
        "role": ctx.role.value,
        "entity_id": ctx.entity_id,
        "permissions": sorted(ROLE_PERMISSIONS.get(ctx.role, frozenset())),
    }


@app.get("/auth/rbac-check/fleet")
async def auth_rbac_fleet_check(
    ctx: AuthContext = _FastAPIDepends(
        build_auth_dependency(lambda: auth_service, allowed_roles=(Role.FLEET_OPERATOR, Role.ENGINEERING_ADMIN), required=True)
    ),
):
    return {"authorized": True, "role": ctx.role.value}


@app.get("/auth/rbac-check/orders/{customer_id}")
async def auth_rbac_customer_order_check(
    customer_id: str,
    ctx: AuthContext = _FastAPIDepends(_require_any_auth),
):
    if ctx.role == Role.CUSTOMER and ctx.entity_id != customer_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Cross-account order access forbidden")
    if ctx.role not in (Role.CUSTOMER, Role.FLEET_OPERATOR, Role.ENGINEERING_ADMIN, Role.READ_ONLY_ANALYST):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Role cannot read customer orders")
    return {"authorized": True, "customer_id": customer_id, "role": ctx.role.value}


@app.get("/health/live")
async def health_live():
    return {"status": "live", "environment": settings.environment}


@app.get("/health/ready")
async def health_ready():
    db_ok = True
    if pg_engine_manager is not None:
        try:
            async with pg_engine_manager.session_factory() as session:
                await session.execute(__import__("sqlalchemy").text("SELECT 1"))
        except Exception:
            db_ok = False
    redis_ok = await redis_service.ping() if redis_service.enabled else True
    if not db_ok:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Database unavailable")
    return {
        "status": "ready" if redis_ok else "degraded",
        "replica_id": settings.replica_id,
        "database_backend": "postgresql" if pg_engine_manager is not None else "sqlite",
        "redis_enabled": redis_service.enabled,
        "redis_connected": await redis_service.ping() if redis_service.enabled else False,
        "environment": settings.environment,
    }


@app.get("/metrics", response_class=_PlainTextResponse)
async def prometheus_metrics(
    authorization: Optional[str] = Header(default=None),
    x_scrape_token: Optional[str] = Header(default=None, alias="X-Scrape-Token"),
):
    scrape_token = getattr(settings, "prometheus_scrape_token", "")
    authorized_scrape = bool(
        scrape_token and x_scrape_token and hmac.compare_digest(x_scrape_token.strip(), scrape_token)
    )
    if not authorized_scrape:
        if not authorization or not authorization.lower().startswith("bearer "):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Authentication or valid scrape token required",
            )
        token = authorization.split(" ", 1)[1].strip()
        ctx = await auth_service.verify_access_token_async(token, pg_engine_manager, auth_repo)
        if ctx.role not in (Role.READ_ONLY_ANALYST, Role.FLEET_OPERATOR, Role.ENGINEERING_ADMIN):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Insufficient role for metrics access",
            )
    db_backend = "postgresql" if pg_engine_manager is not None else "sqlite"
    return metrics_registry.render_prometheus(
        active_ws_connections=len(manager.active_connections),
        db_backend=db_backend,
        db_healthy=True,
        extra_gauges={
            "zestflow_redis_connected": 1 if (redis_service.enabled and await redis_service.ping()) else 0,
            "zestflow_active_des_runs": len(_ACTIVE_DES_SIMS),
            "zestflow_otel_enabled": 1 if otel_status_dict().get("enabled") else 0,
        },
    )


class LifecycleOrderCreateRequest(BaseModel):
    restaurant_id: str
    menu_item_id: Optional[str] = None
    destination_lat: float = 17.5230
    destination_lon: float = 78.6338
    idempotency_key: Optional[str] = None


class LifecycleOrderTransitionRequest(BaseModel):
    target_status: str


@app.post("/orders/lifecycle/create")
async def create_lifecycle_order(
    payload: LifecycleOrderCreateRequest,
    ctx: AuthContext = _FastAPIDepends(_require_any_auth),
):
    from core.order_lifecycle import customer_lifecycle_orchestrator

    try:
        rec = await customer_lifecycle_orchestrator.create_and_optimize_order(
            customer_id=ctx.entity_id or ctx.user_id,
            restaurant_id=payload.restaurant_id,
            menu_item_id=payload.menu_item_id,
            destination_lat=payload.destination_lat,
            destination_lon=payload.destination_lon,
            idempotency_key=payload.idempotency_key,
            catalogue_service=catalogue_service,
            pg_engine_manager=pg_engine_manager,
            ws_manager=manager,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return rec.to_dict()


@app.post("/orders/lifecycle/{order_id}/advance")
async def advance_lifecycle_order(
    order_id: str,
    payload: LifecycleOrderTransitionRequest,
    ctx: AuthContext = _FastAPIDepends(_require_any_auth),
):
    from core.order_lifecycle import customer_lifecycle_orchestrator

    existing = customer_lifecycle_orchestrator.get_order(order_id)
    if existing is None:
        raise HTTPException(status_code=404, detail="Lifecycle order not found")
    if ctx.role == Role.CUSTOMER and existing.customer_id != (ctx.entity_id or ctx.user_id):
        raise HTTPException(status_code=403, detail="Forbidden")
    try:
        rec = await customer_lifecycle_orchestrator.transition_order(
            order_id=order_id,
            target_status=payload.target_status.upper(),
            pg_engine_manager=pg_engine_manager,
            ws_manager=manager,
        )
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    return rec.to_dict()


@app.post("/orders/lifecycle/{order_id}/cancel")
async def cancel_lifecycle_order(
    order_id: str,
    ctx: AuthContext = _FastAPIDepends(_require_any_auth),
):
    return await advance_lifecycle_order(
        order_id=order_id,
        payload=LifecycleOrderTransitionRequest(target_status="CANCELLED"),
        ctx=ctx,
    )


@app.get("/orders/lifecycle/{order_id}")
async def get_lifecycle_order(
    order_id: str,
    ctx: AuthContext = _FastAPIDepends(_require_any_auth),
):
    from core.order_lifecycle import customer_lifecycle_orchestrator

    rec = customer_lifecycle_orchestrator.get_order(order_id)
    if rec is None:
        raise HTTPException(status_code=404, detail="Lifecycle order not found")
    if ctx.role == Role.CUSTOMER and rec.customer_id != (ctx.entity_id or ctx.user_id):
        raise HTTPException(status_code=403, detail="Forbidden")
    return rec.to_dict()


@app.get("/orders/lifecycle")
async def list_lifecycle_orders(
    ctx: AuthContext = _FastAPIDepends(_require_any_auth),
):
    from core.order_lifecycle import customer_lifecycle_orchestrator

    cust_filter = (ctx.entity_id or ctx.user_id) if ctx.role == Role.CUSTOMER else None
    items = customer_lifecycle_orchestrator.list_orders(customer_id=cust_filter)
    return {"orders": [o.to_dict() for o in items], "count": len(items)}


# ==============================================================================
# Phase 13: Unified Multi-Item Commerce, Expanded Catalogue & Customer Profile
# ==============================================================================


class AuthRegisterRequest(BaseModel):
    email: str
    password: str
    full_name: str = "ZestFlow Customer"


class CartQuoteItemInput(BaseModel):
    item_id: str
    quantity: int = 1
    variant_id: Optional[str] = None
    addon_ids: list[str] = []
    special_instructions: Optional[str] = None


class CartQuoteRequest(BaseModel):
    restaurant_id: str
    items: list[CartQuoteItemInput]
    delivery_mode: str = "IMMEDIATE"
    promo_code: Optional[str] = None
    destination_lat: Optional[float] = None
    destination_lon: Optional[float] = None


class UnifiedOrderCreateRequest(BaseModel):
    restaurant_id: str
    items: list[CartQuoteItemInput]
    destination_lat: float = 17.5230
    destination_lon: float = 78.6338
    destination_label: str = "Hostel Gate 2"
    delivery_mode: str = "IMMEDIATE"
    payment_method: str = "COD_SIMULATED"
    promo_code: Optional[str] = None
    scheduled_target_iso: Optional[str] = None
    idempotency_key: Optional[str] = None


class ProfileUpdateRequest(BaseModel):
    full_name: Optional[str] = None
    phone: Optional[str] = None
    dietary_preference: Optional[str] = None


class AddressCreateRequest(BaseModel):
    label: str
    display_address: str
    lat: float
    lon: float
    campus_zone_id: str = "ZONE_ACADEMIC_CORE"
    is_default: bool = False


@app.post("/auth/register")
async def auth_register(payload: AuthRegisterRequest):
    import uuid as _uuid

    email_norm = payload.email.strip().lower()
    if "@" not in email_norm or len(payload.password) < 6:
        raise HTTPException(status_code=400, detail="Valid email and password (min 6 chars) required")
    uid = f"usr-{_uuid.uuid4().hex[:8]}"
    cust_id = f"CUST-{_uuid.uuid4().hex[:6].upper()}"
    try:
        user = auth_service.register_user(
            user_id=uid,
            email=email_norm,
            password=payload.password,
            role=Role.CUSTOMER,
            entity_id=cust_id,
        )
    except ValueError as exc:
        raise HTTPException(status_code=409, detail="Account already exists") from exc
    if pg_engine_manager is not None:
        await auth_repo.upsert_user(
            pg_engine_manager,
            user_id=user.user_id,
            email=user.email,
            password_hash=user.password_hash,
            role=user.role.value,
            entity_id=user.entity_id,
        )
    from core.unified_commerce import unified_commerce_service

    await unified_commerce_service.update_profile(
        cust_id, {"full_name": payload.full_name}, pg_engine_manager=pg_engine_manager
    )
    return await auth_service.authenticate_async(email_norm, payload.password, pg_engine_manager, auth_repo)


@app.get("/commerce/restaurants")
async def commerce_list_restaurants(
    search: Optional[str] = None,
    cuisine: Optional[str] = None,
    dietary: Optional[str] = None,
    veg_only: Optional[bool] = None,
    lat: Optional[float] = None,
    lon: Optional[float] = None,
    ref_lat: float = 17.5230,
    ref_lon: float = 78.6338,
):
    from core.unified_commerce import unified_commerce_service

    await unified_commerce_service.ensure_pg_seeded(pg_engine_manager)
    effective_lat = lat if lat is not None else ref_lat
    effective_lon = lon if lon is not None else ref_lon
    rows = unified_commerce_service.list_restaurants(
        search=search,
        cuisine=cuisine,
        dietary=dietary,
        veg_only=veg_only,
        ref_lat=effective_lat,
        ref_lon=effective_lon,
    )
    return {
        "restaurants": rows,
        "total": len(rows),
        "reference_coords": [effective_lat, effective_lon],
        "is_demo_catalogue": True,
    }


@app.get("/commerce/restaurants/{restaurant_id}")
async def commerce_get_restaurant(
    restaurant_id: str,
    lat: Optional[float] = None,
    lon: Optional[float] = None,
    ref_lat: float = 17.5230,
    ref_lon: float = 78.6338,
):
    from core.unified_commerce import unified_commerce_service

    await unified_commerce_service.ensure_pg_seeded(pg_engine_manager)
    effective_lat = lat if lat is not None else ref_lat
    effective_lon = lon if lon is not None else ref_lon
    detail = unified_commerce_service.get_restaurant_detail(
        restaurant_id, ref_lat=effective_lat, ref_lon=effective_lon
    )
    if detail is None:
        raise HTTPException(status_code=404, detail="Restaurant not found")
    return detail


@app.get("/commerce/categories")
async def commerce_list_categories():
    from core.unified_commerce import unified_commerce_service

    return {"categories": unified_commerce_service.list_categories()}


@app.post("/commerce/cart/quote")
async def commerce_quote_cart(payload: CartQuoteRequest):
    from core.unified_commerce import CartValidationError, unified_commerce_service

    try:
        return unified_commerce_service.quote_cart(
            restaurant_id=payload.restaurant_id,
            items=[i.model_dump() for i in payload.items],
            delivery_mode=payload.delivery_mode,
            promo_code=payload.promo_code,
            destination_lat=payload.destination_lat,
            destination_lon=payload.destination_lon,
        )
    except CartValidationError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/commerce/orders")
async def commerce_create_order(
    payload: UnifiedOrderCreateRequest,
    ctx: AuthContext = _FastAPIDepends(_require_any_auth),
):
    from core.unified_commerce import CartValidationError, unified_commerce_service

    try:
        doc = await unified_commerce_service.create_order(
            customer_id=ctx.entity_id or ctx.user_id,
            restaurant_id=payload.restaurant_id,
            items=[i.model_dump() for i in payload.items],
            destination_lat=payload.destination_lat,
            destination_lon=payload.destination_lon,
            destination_label=payload.destination_label,
            delivery_mode=payload.delivery_mode,
            payment_method=payload.payment_method,
            promo_code=payload.promo_code,
            scheduled_target_iso=payload.scheduled_target_iso,
            idempotency_key=payload.idempotency_key,
            pg_engine_manager=pg_engine_manager,
            ws_manager=manager,
        )
    except CartValidationError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    # Bridge the unified commerce order into SimulationEngine for live map & 1s WS ticks
    if doc["order_id"] not in engine.orders:
        try:
            target_dt = None
            if payload.scheduled_target_iso:
                raw_target_dt = datetime.fromisoformat(payload.scheduled_target_iso.replace("Z", "+00:00"))
                wall_now = datetime.now(settings.timezone)
                lead_delta = raw_target_dt - wall_now
                if lead_delta.total_seconds() < 1200:
                    lead_delta = timedelta(minutes=45)
                target_dt = max(raw_target_dt, engine.sim_clock + lead_delta)
            item_summary = ", ".join(
                f"{line['quantity']}x {line['item_name']}" for line in doc["items"][:3]
            )
            if len(doc["items"]) > 3:
                item_summary += f" (+{len(doc['items']) - 3} more)"
            sim_res = await engine.create_order(
                explicit_order_id=doc["order_id"],
                restaurant=doc["restaurant_name"],
                food_item=item_summary[:120],
                location=doc["destination"]["label"],
                target_time=target_dt,
                restaurant_coords=doc["logistics"].get("restaurant_coords"),
                drop_coords=[doc["destination"]["lat"], doc["destination"]["lon"]],
                route_coords=doc["logistics"].get("route_coords"),
                kpt_mins=min(10.0, max(1.0, float(doc["logistics"].get("predicted_prep_mins", 6.0)) * 0.25)),
                freshness_limit_mins=30.0,
                allow_pool=(doc["delivery_mode"] == "POOLED"),
                customer_session_id=ctx.entity_id or ctx.user_id,
            )
            if not engine.running:
                await engine.start()
            unified_commerce_service.overlay_sim_order(doc, engine.orders.get(doc["order_id"]))
            doc["logistics"]["sim_order_state"] = sim_res.get("state")
            await manager.broadcast(engine.get_snapshot())
        except Exception as sim_exc:
            logger.warning("commerce_sim_bridge_warning order_id=%s err=%s", doc["order_id"], sim_exc)

    return doc


@app.get("/commerce/orders")
async def commerce_list_orders(ctx: AuthContext = _FastAPIDepends(_require_any_auth)):
    from core.unified_commerce import unified_commerce_service

    cust_filter = (ctx.entity_id or ctx.user_id) if ctx.role == Role.CUSTOMER else None
    rows = await unified_commerce_service.list_orders(
        customer_id=cust_filter, pg_engine_manager=pg_engine_manager
    )
    for row in rows:
        unified_commerce_service.overlay_sim_order(row, engine.orders.get(row["order_id"]))
    return {"orders": rows, "total": len(rows)}


@app.get("/commerce/orders/{order_id}")
async def commerce_get_order(order_id: str, ctx: AuthContext = _FastAPIDepends(_require_any_auth)):
    from core.unified_commerce import unified_commerce_service

    doc = await unified_commerce_service.get_order(order_id, pg_engine_manager=pg_engine_manager)
    if doc is None:
        raise HTTPException(status_code=404, detail="Order not found")
    if ctx.role == Role.CUSTOMER and doc["customer_id"] != (ctx.entity_id or ctx.user_id):
        raise HTTPException(status_code=403, detail="Unauthorized order access")
    unified_commerce_service.overlay_sim_order(doc, engine.orders.get(order_id))
    return doc


@app.post("/commerce/orders/{order_id}/advance")
async def commerce_advance_order(
    order_id: str,
    payload: LifecycleOrderTransitionRequest,
    ctx: AuthContext = _FastAPIDepends(_require_any_auth),
):
    from core.unified_commerce import CartValidationError, unified_commerce_service

    doc = await unified_commerce_service.get_order(order_id, pg_engine_manager=pg_engine_manager)
    if doc is None:
        raise HTTPException(status_code=404, detail="Order not found")
    if ctx.role == Role.CUSTOMER and doc["customer_id"] != (ctx.entity_id or ctx.user_id):
        raise HTTPException(status_code=403, detail="Unauthorized order access")
    try:
        return await unified_commerce_service.transition_order(
            order_id=order_id,
            target_status=payload.target_status,
            pg_engine_manager=pg_engine_manager,
            ws_manager=manager,
        )
    except CartValidationError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc


@app.post("/commerce/orders/{order_id}/cancel")
async def commerce_cancel_order(order_id: str, ctx: AuthContext = _FastAPIDepends(_require_any_auth)):
    res = await commerce_advance_order(
        order_id=order_id,
        payload=LifecycleOrderTransitionRequest(target_status="CANCELLED"),
        ctx=ctx,
    )
    if order_id in engine.orders:
        try:
            await engine.cancel_order(order_id)
            await manager.broadcast(engine.get_snapshot())
        except Exception:
            pass
    return res


@app.get("/commerce/profile")
async def commerce_get_profile(ctx: AuthContext = _FastAPIDepends(_require_any_auth)):
    from core.unified_commerce import unified_commerce_service

    return await unified_commerce_service.get_profile(
        ctx.entity_id or ctx.user_id, pg_engine_manager=pg_engine_manager
    )


@app.post("/commerce/profile")
async def commerce_update_profile(
    payload: ProfileUpdateRequest,
    ctx: AuthContext = _FastAPIDepends(_require_any_auth),
):
    from core.unified_commerce import unified_commerce_service

    return await unified_commerce_service.update_profile(
        ctx.entity_id or ctx.user_id,
        payload.model_dump(),
        pg_engine_manager=pg_engine_manager,
    )


@app.get("/commerce/addresses")
async def commerce_list_addresses(ctx: AuthContext = _FastAPIDepends(_require_any_auth)):
    from core.unified_commerce import unified_commerce_service

    return {
        "addresses": await unified_commerce_service.list_addresses(
            ctx.entity_id or ctx.user_id, pg_engine_manager=pg_engine_manager
        )
    }


@app.post("/commerce/addresses")
async def commerce_add_address(
    payload: AddressCreateRequest,
    ctx: AuthContext = _FastAPIDepends(_require_any_auth),
):
    from core.unified_commerce import unified_commerce_service

    return await unified_commerce_service.add_address(
        ctx.entity_id or ctx.user_id,
        payload.model_dump(),
        pg_engine_manager=pg_engine_manager,
    )


@app.get("/commerce/favorites")
async def commerce_list_favorites(ctx: AuthContext = _FastAPIDepends(_require_any_auth)):
    from core.unified_commerce import unified_commerce_service

    return {
        "favorites": await unified_commerce_service.list_favorites(
            ctx.entity_id or ctx.user_id, pg_engine_manager=pg_engine_manager
        )
    }


@app.post("/commerce/favorites/{restaurant_id}")
async def commerce_toggle_favorite(
    restaurant_id: str,
    ctx: AuthContext = _FastAPIDepends(_require_any_auth),
):
    from core.unified_commerce import unified_commerce_service

    return await unified_commerce_service.toggle_favorite(
        ctx.entity_id or ctx.user_id,
        restaurant_id,
        pg_engine_manager=pg_engine_manager,
    )
