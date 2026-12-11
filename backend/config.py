from __future__ import annotations

import os
from dataclasses import dataclass
from datetime import timedelta, timezone, tzinfo
from pathlib import Path
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from dotenv import load_dotenv

ENV_PATH = Path(__file__).resolve().parent / ".env"
if ENV_PATH.exists():
    load_dotenv(ENV_PATH)

try:
    IST_TZ: tzinfo = ZoneInfo("Asia/Kolkata")
except ZoneInfoNotFoundError:
    IST_TZ = timezone(timedelta(hours=5, minutes=30), name="Asia/Kolkata")


def _parse_bool(raw: str, default: bool) -> bool:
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


@dataclass(frozen=True)
class Settings:
    frontend_origins: list[str]
    backend_port: int
    sim_time_scale: float
    sim_tick_interval_seconds: float
    sim_demo_mode: bool
    timezone: tzinfo = IST_TZ


def load_settings() -> Settings:
    return Settings(
        frontend_origins=_parse_origins(os.getenv("FRONTEND_ORIGINS")),
        backend_port=int(os.getenv("BACKEND_PORT", "8000")),
        sim_time_scale=float(os.getenv("SIM_TIME_SCALE", "10.0")),
        sim_tick_interval_seconds=float(os.getenv("SIM_TICK_INTERVAL_SECONDS", "1.0")),
        sim_demo_mode=_parse_bool(os.getenv("SIM_DEMO_MODE", "true"), True),
    )


settings = load_settings()
