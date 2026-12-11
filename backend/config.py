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
        frontend_origins=_parse_origins(os.getenv("FRONTEND_ORIGINS")),
        backend_port=int(os.getenv("BACKEND_PORT", "8000")),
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
    )


settings = load_settings()
