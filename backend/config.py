from __future__ import annotations

import os
from dataclasses import dataclass
from datetime import timedelta, timezone, tzinfo
from pathlib import Path
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from dotenv import load_dotenv

BACKEND_ROOT = Path(__file__).resolve().parent
ENV_PATH = BACKEND_ROOT / ".env"
if ENV_PATH.exists():
    load_dotenv(ENV_PATH)

try:
    IST_TZ: tzinfo = ZoneInfo("Asia/Kolkata")
except ZoneInfoNotFoundError:
    IST_TZ = timezone(timedelta(hours=5, minutes=30), name="Asia/Kolkata")


def _parse_bool(raw: str | None, default: bool) -> bool:
    if raw is None:
        return default
    return raw.strip().lower() in ("1", "true", "yes", "on")


def _parse_origins(raw: str | None) -> list[str]:
    if not raw:
        return ["http://localhost:5173", "http://127.0.0.1:5173"]
    origins = [
        origin.strip()
        for origin in raw.split(",")
        if origin.strip() and origin.strip() != "*"
    ]
    return origins or ["http://localhost:5173", "http://127.0.0.1:5173"]


def _resolve_db_path(raw: str | None) -> Path:
    path_str = (raw or "data/zestflow_cache.db").strip()
    path = Path(path_str)
    if not path.is_absolute():
        return BACKEND_ROOT / path
    return path


@dataclass(frozen=True)
class Settings:
    frontend_origins: list[str]
    backend_port: int
    nominatim_url: str
    nominatim_user_agent: str
    nominatim_contact_email: str
    nominatim_rate_limit_seconds: float
    osrm_url: str
    database_path: Path
    geocoding_cache_ttl_seconds: int
    route_cache_ttl_seconds: int
    matrix_cache_ttl_seconds: int
    http_timeout_seconds: float
    http_max_retries: int
    offline_demo_mode: bool
    sim_time_scale: float
    sim_tick_interval_seconds: float
    campus_delivery_radius_km: float
    gbfs_order_threshold: int = 4
    upper_bound_speed_kmh: float = 60.0
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"
    gemini_enabled: bool = False
    gemini_search_grounding_enabled: bool = False
    ai_allow_paid_usage: bool = False
    gemini_timeout_seconds: float = 20.0
    gemini_max_retries: int = 2
    gemini_max_output_tokens: int = 1024
    ai_max_requests_per_minute: int = 5
    ai_max_requests_per_day: int = 50
    ai_max_concurrent_requests: int = 2
    food_intelligence_cache_ttl_seconds: int = 86400
    ai_fallback_enabled: bool = True
    live_pulse_enabled: bool = True
    live_pulse_window_hours: float = 48.0
    live_pulse_half_life_hours: float = 6.0
    review_ai_sentiment_enabled: bool = False
    review_external_grounding_enabled: bool = False
    review_demo_mode: bool = False
    review_cache_ttl_seconds: int = 300
    review_max_text_length: int = 2000
    review_max_tags: int = 3
    review_min_confidence_sample_size: int = 3
    timely_ordering_enabled: bool = True
    delivery_slot_minutes: int = 15
    max_advance_order_hours: int = 168
    default_kitchen_capacity: int = 12
    default_kitchen_slot_minutes: int = 15
    default_operational_buffer_mins: float = 2.5
    default_gate_handover_mins: float = 1.5
    scheduled_pool_window_mins: float = 10.0
    schedule_reoptimization_interval_seconds: float = 30.0
    max_early_delivery_mins: float = 5.0
    max_late_delivery_mins: float = 5.0
    kot_reschedule_threshold_mins: float = 2.0
    schedule_persistence_enabled: bool = True
    schedule_restore_on_startup: bool = False
    tomtom_api_key: str = ""
    tomtom_enabled: bool = False
    tomtom_incidents_enabled: bool = False
    tomtom_base_url: str = "https://api.tomtom.com"
    traffic_refresh_seconds: int = 120
    traffic_max_samples_per_route: int = 5
    traffic_max_requests_per_day: int = 200
    traffic_max_requests_per_month: int = 2500
    traffic_max_concurrent_requests: int = 2
    traffic_min_confidence: float = 0.7
    traffic_allow_paid_usage: bool = False
    weather_enabled: bool = True
    weather_api_url: str = "https://api.open-meteo.com/v1/forecast"
    weather_refresh_seconds: int = 900
    weather_light_rain_multiplier: float = 1.10
    weather_moderate_rain_multiplier: float = 1.20
    weather_heavy_rain_multiplier: float = 1.40
    rerouting_enabled: bool = True
    rerouting_min_improvement_percent: float = 10.0
    rerouting_cooldown_seconds: float = 60.0
    environment_fallback_enabled: bool = True
    chaos_enabled: bool = True
    admin_api_key: str = ""
    websocket_send_timeout_seconds: float = 0.5
    max_request_body_bytes: int = 262_144
    environment: str = "development"
    jwt_secret_key: str = ""
    jwt_access_ttl_seconds: int = 900
    jwt_refresh_ttl_seconds: int = 604800
    auth_enforced: bool = False
    rate_limit_enabled: bool = True
    ws_max_connections: int = 200
    ws_max_message_bytes: int = 65_536
    debug: bool = False
    redis_enabled: bool = False
    redis_url: str = ""
    redis_socket_timeout_seconds: float = 2.0
    redis_cache_ttl_seconds: int = 300
    replica_id: str = "replica-local"
    otel_enabled: bool = False
    otel_exporter_endpoint: str = ""
    otel_sample_ratio: float = 1.0
    prometheus_scrape_token: str = ""
    grafana_url: str = "http://127.0.0.1:3000"
    timezone: tzinfo = IST_TZ

    @property
    def sim_demo_mode(self) -> bool:
        return self.offline_demo_mode


def load_settings() -> Settings:
    offline_raw = os.getenv("OFFLINE_DEMO_MODE")
    if offline_raw is None:
        offline_raw = os.getenv("SIM_DEMO_MODE", "false")

    tick_raw = os.getenv("SIMULATION_TICK_SECONDS")
    if tick_raw is None:
        tick_raw = os.getenv("SIM_TICK_INTERVAL_SECONDS", "1.0")

    rate_limit = max(1.0, float(os.getenv("NOMINATIM_RATE_LIMIT_SECONDS", "1")))

    return Settings(
        frontend_origins=_parse_origins(os.getenv("FRONTEND_ORIGINS")) + [o.strip() for o in os.getenv("DEVELOPMENT_ORIGINS", "").split(",") if o.strip() and o.strip() != "*"],
        backend_port=int(os.getenv("PORT") or os.getenv("BACKEND_PORT") or "8000"),
        nominatim_url=os.getenv("NOMINATIM_URL", "https://nominatim.openstreetmap.org").rstrip("/"),
        nominatim_user_agent=os.getenv("NOMINATIM_USER_AGENT", "ZestFlow-Hackathon").strip(),
        nominatim_contact_email=os.getenv("NOMINATIM_CONTACT_EMAIL", "").strip(),
        nominatim_rate_limit_seconds=rate_limit,
        osrm_url=os.getenv("OSRM_URL", "https://router.project-osrm.org").rstrip("/"),
        database_path=_resolve_db_path(os.getenv("DATABASE_PATH")),
        geocoding_cache_ttl_seconds=int(os.getenv("GEOCODING_CACHE_TTL_SECONDS", "2592000")),
        route_cache_ttl_seconds=int(os.getenv("ROUTE_CACHE_TTL_SECONDS", "86400")),
        matrix_cache_ttl_seconds=int(os.getenv("MATRIX_CACHE_TTL_SECONDS", "86400")),
        http_timeout_seconds=float(os.getenv("HTTP_TIMEOUT_SECONDS", "15")),
        http_max_retries=int(os.getenv("HTTP_MAX_RETRIES", "2")),
        offline_demo_mode=_parse_bool(offline_raw, False),
        sim_time_scale=float(os.getenv("SIM_TIME_SCALE", "10.0")),
        sim_tick_interval_seconds=float(tick_raw),
        campus_delivery_radius_km=float(os.getenv("CAMPUS_DELIVERY_RADIUS_KM", "25.0")),
        gbfs_order_threshold=int(os.getenv("GBFS_ORDER_THRESHOLD", "4")),
        upper_bound_speed_kmh=float(os.getenv("UPPER_BOUND_SPEED_KMH", "60.0")),
        gemini_api_key=os.getenv("GEMINI_API_KEY", "").strip(),
        gemini_model=(os.getenv("GEMINI_MODEL") or "gemini-2.5-flash").strip(),
        gemini_enabled=_parse_bool(os.getenv("GEMINI_ENABLED"), False),
        gemini_search_grounding_enabled=_parse_bool(
            os.getenv("GEMINI_SEARCH_GROUNDING_ENABLED"), False
        ),
        ai_allow_paid_usage=_parse_bool(os.getenv("AI_ALLOW_PAID_USAGE"), False),
        gemini_timeout_seconds=max(1.0, float(os.getenv("GEMINI_TIMEOUT_SECONDS", "20"))),
        gemini_max_retries=max(0, int(os.getenv("GEMINI_MAX_RETRIES", "2"))),
        gemini_max_output_tokens=max(64, int(os.getenv("GEMINI_MAX_OUTPUT_TOKENS", "1024"))),
        ai_max_requests_per_minute=max(1, int(os.getenv("AI_MAX_REQUESTS_PER_MINUTE", "5"))),
        ai_max_requests_per_day=max(1, int(os.getenv("AI_MAX_REQUESTS_PER_DAY", "50"))),
        ai_max_concurrent_requests=max(1, int(os.getenv("AI_MAX_CONCURRENT_REQUESTS", "2"))),
        food_intelligence_cache_ttl_seconds=max(
            60, int(os.getenv("FOOD_INTELLIGENCE_CACHE_TTL_SECONDS", "86400"))
        ),
        ai_fallback_enabled=_parse_bool(os.getenv("AI_FALLBACK_ENABLED"), True),
        live_pulse_enabled=_parse_bool(os.getenv("LIVE_PULSE_ENABLED"), True),
        live_pulse_window_hours=max(1.0, float(os.getenv("LIVE_PULSE_WINDOW_HOURS", "48"))),
        live_pulse_half_life_hours=max(0.25, float(os.getenv("LIVE_PULSE_HALF_LIFE_HOURS", "6"))),
        review_ai_sentiment_enabled=_parse_bool(os.getenv("REVIEW_AI_SENTIMENT_ENABLED"), False),
        review_external_grounding_enabled=_parse_bool(
            os.getenv("REVIEW_EXTERNAL_GROUNDING_ENABLED"), False
        ),
        review_demo_mode=_parse_bool(os.getenv("REVIEW_DEMO_MODE"), False),
        review_cache_ttl_seconds=max(10, int(os.getenv("REVIEW_CACHE_TTL_SECONDS", "300"))),
        review_max_text_length=max(50, int(os.getenv("REVIEW_MAX_TEXT_LENGTH", "2000"))),
        review_max_tags=max(1, int(os.getenv("REVIEW_MAX_TAGS", "3"))),
        review_min_confidence_sample_size=max(
            1, int(os.getenv("REVIEW_MIN_CONFIDENCE_SAMPLE_SIZE", "3"))
        ),
        timely_ordering_enabled=_parse_bool(os.getenv("TIMELY_ORDERING_ENABLED"), True),
        delivery_slot_minutes=max(5, int(os.getenv("DELIVERY_SLOT_MINUTES", "15"))),
        max_advance_order_hours=max(1, int(os.getenv("MAX_ADVANCE_ORDER_HOURS", "168"))),
        default_kitchen_capacity=max(1, int(os.getenv("DEFAULT_KITCHEN_CAPACITY", "12"))),
        default_kitchen_slot_minutes=max(5, int(os.getenv("DEFAULT_KITCHEN_SLOT_MINUTES", "15"))),
        default_operational_buffer_mins=max(
            0.0, float(os.getenv("DEFAULT_OPERATIONAL_BUFFER_MINS", "2.5"))
        ),
        default_gate_handover_mins=max(
            0.0, float(os.getenv("DEFAULT_GATE_HANDOVER_MINS", "1.5"))
        ),
        scheduled_pool_window_mins=max(
            1.0, float(os.getenv("SCHEDULED_POOL_WINDOW_MINS", "10"))
        ),
        schedule_reoptimization_interval_seconds=max(
            5.0, float(os.getenv("SCHEDULE_REOPTIMIZATION_INTERVAL_SECONDS", "30"))
        ),
        max_early_delivery_mins=max(0.0, float(os.getenv("MAX_EARLY_DELIVERY_MINS", "5"))),
        max_late_delivery_mins=max(0.0, float(os.getenv("MAX_LATE_DELIVERY_MINS", "5"))),
        kot_reschedule_threshold_mins=max(
            0.0, float(os.getenv("KOT_RESCHEDULE_THRESHOLD_MINS", "2"))
        ),
        schedule_persistence_enabled=_parse_bool(
            os.getenv("SCHEDULE_PERSISTENCE_ENABLED"), True
        ),
        schedule_restore_on_startup=_parse_bool(
            os.getenv("SCHEDULE_RESTORE_ON_STARTUP"), False
        ),
        tomtom_api_key=os.getenv("TOMTOM_API_KEY", "").strip(),
        tomtom_enabled=_parse_bool(os.getenv("TOMTOM_ENABLED"), False),
        tomtom_incidents_enabled=_parse_bool(os.getenv("TOMTOM_INCIDENTS_ENABLED"), False),
        tomtom_base_url=os.getenv("TOMTOM_BASE_URL", "https://api.tomtom.com").rstrip("/"),
        traffic_refresh_seconds=max(15, int(os.getenv("TRAFFIC_REFRESH_SECONDS", "120"))),
        traffic_max_samples_per_route=max(1, int(os.getenv("TRAFFIC_MAX_SAMPLES_PER_ROUTE", "5"))),
        traffic_max_requests_per_day=max(1, int(os.getenv("TRAFFIC_MAX_REQUESTS_PER_DAY", "200"))),
        traffic_max_requests_per_month=max(
            1, int(os.getenv("TRAFFIC_MAX_REQUESTS_PER_MONTH", "2500"))
        ),
        traffic_max_concurrent_requests=max(
            1, int(os.getenv("TRAFFIC_MAX_CONCURRENT_REQUESTS", "2"))
        ),
        traffic_min_confidence=max(
            0.0, min(1.0, float(os.getenv("TRAFFIC_MIN_CONFIDENCE", "0.7")))
        ),
        traffic_allow_paid_usage=_parse_bool(os.getenv("TRAFFIC_ALLOW_PAID_USAGE"), False),
        weather_enabled=_parse_bool(os.getenv("WEATHER_ENABLED"), True),
        weather_api_url=os.getenv(
            "WEATHER_API_URL", "https://api.open-meteo.com/v1/forecast"
        ).rstrip("/"),
        weather_refresh_seconds=max(60, int(os.getenv("WEATHER_REFRESH_SECONDS", "900"))),
        weather_light_rain_multiplier=max(
            1.0, float(os.getenv("WEATHER_LIGHT_RAIN_MULTIPLIER", "1.10"))
        ),
        weather_moderate_rain_multiplier=max(
            1.0, float(os.getenv("WEATHER_MODERATE_RAIN_MULTIPLIER", "1.20"))
        ),
        weather_heavy_rain_multiplier=max(
            1.0, float(os.getenv("WEATHER_HEAVY_RAIN_MULTIPLIER", "1.40"))
        ),
        rerouting_enabled=_parse_bool(os.getenv("REROUTING_ENABLED"), True),
        rerouting_min_improvement_percent=max(
            0.0, float(os.getenv("REROUTING_MIN_IMPROVEMENT_PERCENT", "10"))
        ),
        rerouting_cooldown_seconds=max(
            0.0, float(os.getenv("REROUTING_COOLDOWN_SECONDS", "60"))
        ),
        environment_fallback_enabled=_parse_bool(
            os.getenv("ENVIRONMENT_FALLBACK_ENABLED"), True
        ),
        chaos_enabled=_parse_bool(os.getenv("CHAOS_ENABLED"), True),
        admin_api_key=os.getenv("ADMIN_API_KEY", "").strip(),
        websocket_send_timeout_seconds=float(os.getenv("WEBSOCKET_SEND_TIMEOUT_SECONDS", "0.5")),
        max_request_body_bytes=max(
            4096, int(os.getenv("MAX_REQUEST_BODY_BYTES", "262144"))
        ),
        environment=(os.getenv("ZESTFLOW_ENV", "development").strip().lower() or "development"),
        jwt_secret_key=(
            os.getenv("JWT_SECRET_KEY", "").strip()
            or ("dev-only-insecure-ephemeral-secret-key-do-not-use-in-prod" if os.getenv("ZESTFLOW_ENV", "development").strip().lower() in ("development", "testing") else "")
        ),
        jwt_access_ttl_seconds=max(60, int(os.getenv("JWT_ACCESS_TTL_SECONDS", "900"))),
        jwt_refresh_ttl_seconds=max(300, int(os.getenv("JWT_REFRESH_TTL_SECONDS", "604800"))),
        auth_enforced=_parse_bool(os.getenv("ZESTFLOW_AUTH_ENFORCED"), False),
        rate_limit_enabled=_parse_bool(os.getenv("RATE_LIMIT_ENABLED"), True),
        ws_max_connections=max(10, int(os.getenv("WS_MAX_CONNECTIONS", "200"))),
        ws_max_message_bytes=max(1024, int(os.getenv("WS_MAX_MESSAGE_BYTES", "65536"))),
        debug=_parse_bool(os.getenv("ZESTFLOW_DEBUG"), False),
        redis_enabled=_parse_bool(os.getenv("REDIS_ENABLED"), bool(os.getenv("REDIS_URL", "").strip())),
        redis_url=os.getenv("REDIS_URL", "").strip(),
        redis_socket_timeout_seconds=max(0.2, float(os.getenv("REDIS_SOCKET_TIMEOUT_SECONDS", "2.0"))),
        redis_cache_ttl_seconds=max(10, int(os.getenv("REDIS_CACHE_TTL_SECONDS", "300"))),
        replica_id=(os.getenv("REPLICA_ID", "").strip() or os.getenv("HOSTNAME", "replica-local").strip() or "replica-local"),
        otel_enabled=_parse_bool(os.getenv("OTEL_ENABLED"), False),
        otel_exporter_endpoint=os.getenv("OTEL_EXPORTER_OTLP_ENDPOINT", "").strip(),
        otel_sample_ratio=max(0.0, min(1.0, float(os.getenv("OTEL_SAMPLE_RATIO", "1.0")))),
        prometheus_scrape_token=os.getenv("PROMETHEUS_SCRAPE_TOKEN", "").strip(),
        grafana_url=os.getenv("GRAFANA_URL", "http://127.0.0.1:3000").strip(),
    )


def validate_production_settings(cfg: Settings) -> None:
    """Fail fast on insecure staging/production settings."""
    if cfg.environment in ("staging", "production"):
        if cfg.debug:
            raise RuntimeError("ZESTFLOW_DEBUG must be false in staging/production")
        if not cfg.jwt_secret_key or len(cfg.jwt_secret_key) < 32 or "dev-only" in cfg.jwt_secret_key:
            raise RuntimeError("JWT_SECRET_KEY (>= 32 chars) must be explicitly set in staging/production")
        if not cfg.admin_api_key or len(cfg.admin_api_key) < 16:
            raise RuntimeError("ADMIN_API_KEY (>= 16 chars) must be explicitly set in staging/production")
        db_url = os.getenv("DATABASE_URL", "")
        if "zestflow_dev_only_change_me" in db_url:
            raise RuntimeError("Default development database credentials are forbidden in staging/production")


settings = load_settings()
