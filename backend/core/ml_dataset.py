"""Phase 7 Deterministic Synthetic Delivery Dataset Generator & Provenance Metadata."""
from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Any

import numpy as np
import pandas as pd

DATASET_PROVENANCE = "synthetic_zestflow_v1"
DATASET_LICENSE = "MIT (synthetic ZestFlow 3.0 operational simulation)"

FOOD_CATEGORIES = [
    "PIZZA",
    "BURGERS",
    "FRIES",
    "BIRYANI",
    "RICE_MEALS",
    "INDIAN_BREADS",
    "ICE_CREAM",
    "COLD_DESSERTS",
    "BEVERAGES",
    "FRIED_SNACKS",
]
BASE_PREP_BY_CAT = {
    "PIZZA": 14.0,
    "BURGERS": 10.0,
    "FRIES": 6.0,
    "BIRYANI": 12.0,
    "RICE_MEALS": 11.0,
    "INDIAN_BREADS": 9.0,
    "ICE_CREAM": 4.0,
    "COLD_DESSERTS": 4.5,
    "BEVERAGES": 3.5,
    "FRIED_SNACKS": 7.5,
}
VEHICLE_TYPES = ["BIKE", "SCOOTER", "EV_CYCLE"]
VEHICLE_SPEED_KMH = {"BIKE": 26.0, "SCOOTER": 23.0, "EV_CYCLE": 17.0}
WEATHER_CONDITIONS = ["CLEAR", "LIGHT_RAIN", "HEAVY_RAIN"]
WEATHER_PENALTY = {"CLEAR": 1.0, "LIGHT_RAIN": 1.18, "HEAVY_RAIN": 1.42}

NUMERIC_FEATURES = [
    "road_distance_km",
    "rider_to_rest_km",
    "baseline_routing_eta_mins",
    "estimated_prep_mins",
    "restaurant_hist_prep_std",
    "rider_avg_speed_kmh",
    "traffic_multiplier",
    "hour_of_day",
    "day_of_week",
    "is_weekend",
    "is_peak_hour",
    "batch_size",
    "route_stop_count",
    "estimated_detour_km",
    "rider_active_load",
    "quoted_sla_mins",
]
CATEGORICAL_FEATURES = ["vehicle_type", "weather_condition", "food_category"]
ALL_FEATURES = NUMERIC_FEATURES + CATEGORICAL_FEATURES


@dataclass(frozen=True)
class DatasetCard:
    dataset_version: str
    provenance: str
    license: str
    is_synthetic: bool
    record_count: int
    seed: int
    scenario_shift: bool
    notes: str


def generate_synthetic_delivery_dataset(
    n_records: int = 5000,
    *,
    seed: int = 42,
    scenario_shift: bool = False,
    n_restaurants: int = 40,
    n_riders: int = 60,
) -> tuple[pd.DataFrame, DatasetCard]:
    """Generate a reproducible synthetic delivery dataset with stochastic operational variability.

    Targets:
      - actual_prep_mins: realized kitchen preparation duration (minutes)
      - actual_eta_mins: realized total delivery duration from order placement to drop (minutes)
      - is_delayed: 1 if actual_eta_mins > quoted_sla_mins + 5.0 else 0
    """
    if n_records <= 0:
        raise ValueError("n_records must be positive")
    rng = np.random.default_rng(seed)

    base_ts = datetime(2026, 10, 1, 8, 0, tzinfo=timezone.utc)
    if scenario_shift:
        base_ts = datetime(2026, 11, 15, 8, 0, tzinfo=timezone.utc)

    # Chronological timestamps across 30 days
    minute_offsets = np.sort(rng.integers(0, 30 * 24 * 60, size=n_records))
    timestamps = [base_ts + timedelta(minutes=int(m)) for m in minute_offsets]
    hours = np.array([ts.hour for ts in timestamps], dtype=float)
    dows = np.array([ts.weekday() for ts in timestamps], dtype=float)
    is_weekend = (dows >= 5).astype(float)
    is_peak = (((hours >= 12) & (hours <= 14)) | ((hours >= 19) & (hours <= 21))).astype(float)

    rest_offset = 1000 if scenario_shift else 0
    rider_offset = 2000 if scenario_shift else 0
    rest_ids = [f"REST_{rest_offset + int(i)}" for i in rng.integers(1, n_restaurants + 1, size=n_records)]
    rider_ids = [f"RIDER_{rider_offset + int(i)}" for i in rng.integers(1, n_riders + 1, size=n_records)]

    # Latent restaurant & rider effects (unobserved directly; induces realistic variance)
    rest_bias = {f"REST_{rest_offset + i}": float(rng.normal(0.0, 2.2)) for i in range(1, n_restaurants + 1)}
    rest_std = {f"REST_{rest_offset + i}": float(rng.uniform(1.2, 4.5)) for i in range(1, n_restaurants + 1)}

    cats = rng.choice(FOOD_CATEGORIES, size=n_records)
    vehicles = rng.choice(VEHICLE_TYPES, size=n_records, p=[0.55, 0.35, 0.10])
    weather_probs = [0.50, 0.30, 0.20] if scenario_shift else [0.75, 0.18, 0.07]
    weathers = rng.choice(WEATHER_CONDITIONS, size=n_records, p=weather_probs)

    road_dist_km = np.round(rng.gamma(shape=2.4, scale=1.35, size=n_records) + 0.4, 3)
    rider_to_rest_km = np.round(rng.gamma(shape=1.6, scale=0.85, size=n_records) + 0.2, 3)
    batch_size = rng.choice([1, 2, 3, 4], size=n_records, p=[0.52, 0.28, 0.14, 0.06]).astype(float)
    route_stop_count = batch_size * 2.0
    detour_km = np.round(np.maximum(0.0, (batch_size - 1.0) * rng.uniform(0.45, 1.35, size=n_records)), 3)
    rider_load = np.minimum(batch_size - 1.0 + rng.integers(0, 2, size=n_records), 3).astype(float)

    traffic_base = np.where(is_peak > 0.5, rng.uniform(1.25, 1.85, size=n_records), rng.uniform(0.95, 1.30, size=n_records))
    if scenario_shift:
        traffic_base = traffic_base * rng.uniform(1.08, 1.25, size=n_records)
    traffic_mult = np.round(traffic_base, 3)

    rider_avg_speed = np.array([VEHICLE_SPEED_KMH[v] + float(rng.normal(0.0, 2.0)) for v in vehicles])
    rider_avg_speed = np.round(np.clip(rider_avg_speed, 11.0, 35.0), 2)

    est_prep = np.array([BASE_PREP_BY_CAT[c] for c in cats], dtype=float)
    est_prep = np.round(est_prep + is_peak * rng.uniform(1.0, 3.5, size=n_records), 2)
    hist_prep_std = np.round(np.array([rest_std[r] for r in rest_ids]), 2)

    baseline_routing_eta = np.round(((road_dist_km + rider_to_rest_km) / rider_avg_speed) * 60.0 * traffic_mult, 2)
    quoted_sla = np.round(est_prep + baseline_routing_eta + (batch_size - 1.0) * 3.5 + 4.0, 2)

    # Realized preparation time with log-normal positive skew & kitchen congestion
    kitchen_shock = rng.lognormal(mean=0.0, sigma=0.35, size=n_records) * hist_prep_std * 0.55
    r_bias_arr = np.array([rest_bias[r] for r in rest_ids])
    actual_prep = np.maximum(
        2.0,
        est_prep + r_bias_arr + 0.65 * is_peak * (batch_size - 1.0) + kitchen_shock + rng.normal(0.0, 1.1, size=n_records),
    )

    # Realized transit time with nonlinear weather x traffic x detour interaction + noise
    w_pen = np.array([WEATHER_PENALTY[w] for w in weathers])
    eff_speed = rider_avg_speed / (traffic_mult * w_pen)
    approach_mins = (rider_to_rest_km / np.maximum(8.0, eff_speed)) * 60.0
    transit_mins = ((road_dist_km + detour_km) / np.maximum(8.0, eff_speed)) * 60.0
    handover_wait = np.maximum(0.0, actual_prep - approach_mins) + (batch_size - 1.0) * 2.2 + rider_load * 0.85
    transit_noise = rng.normal(0.0, 1.6 + 0.25 * road_dist_km, size=n_records)

    actual_eta = np.maximum(4.0, np.maximum(actual_prep, approach_mins) + transit_mins + (batch_size - 1.0) * 2.2 + rider_load * 0.85 + transit_noise)
    # Add occasional heavy tail disruption (~5% orders)
    disruption = (rng.random(size=n_records) < (0.09 if scenario_shift else 0.05)).astype(float) * rng.uniform(5.0, 14.0, size=n_records)
    actual_eta = np.round(actual_eta + disruption, 2)
    actual_prep = np.round(actual_prep, 2)
    is_delayed = (actual_eta > (quoted_sla + 5.0)).astype(int)

    df = pd.DataFrame(
        {
            "order_ts": [ts.isoformat() for ts in timestamps],
            "restaurant_id": rest_ids,
            "rider_id": rider_ids,
            "road_distance_km": road_dist_km,
            "rider_to_rest_km": rider_to_rest_km,
            "baseline_routing_eta_mins": baseline_routing_eta,
            "estimated_prep_mins": est_prep,
            "restaurant_hist_prep_std": hist_prep_std,
            "rider_avg_speed_kmh": rider_avg_speed,
            "traffic_multiplier": traffic_mult,
            "hour_of_day": hours,
            "day_of_week": dows,
            "is_weekend": is_weekend,
            "is_peak_hour": is_peak,
            "batch_size": batch_size,
            "route_stop_count": route_stop_count,
            "estimated_detour_km": detour_km,
            "rider_active_load": rider_load,
            "quoted_sla_mins": quoted_sla,
            "vehicle_type": vehicles,
            "weather_condition": weathers,
            "food_category": cats,
            "actual_prep_mins": actual_prep,
            "actual_eta_mins": actual_eta,
            "is_delayed": is_delayed,
        }
    )

    card = DatasetCard(
        dataset_version=f"{DATASET_PROVENANCE}_s{seed}{'_shift' if scenario_shift else ''}",
        provenance=DATASET_PROVENANCE,
        license=DATASET_LICENSE,
        is_synthetic=True,
        record_count=len(df),
        seed=seed,
        scenario_shift=scenario_shift,
        notes="Synthetic food delivery telemetry with log-normal kitchen shocks and weather/traffic interactions. Not real customer data.",
    )
    return df, card
