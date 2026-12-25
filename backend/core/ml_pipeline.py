"""Phase 7 Leakage-Free Preprocessing, Validation & Splitting Pipeline."""
from __future__ import annotations

from typing import Any

import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

from core.ml_dataset import ALL_FEATURES, CATEGORICAL_FEATURES, NUMERIC_FEATURES

NON_NEGATIVE_FEATURES = {
    "road_distance_km",
    "rider_to_rest_km",
    "baseline_routing_eta_mins",
    "estimated_prep_mins",
    "restaurant_hist_prep_std",
    "traffic_multiplier",
    "batch_size",
    "route_stop_count",
    "estimated_detour_km",
    "rider_active_load",
    "quoted_sla_mins",
}


def validate_feature_dataframe(df: pd.DataFrame, *, require_targets: bool = False) -> pd.DataFrame:
    """Validate schema, reject negative/invalid values on non-negative columns, and coerce types."""
    missing = [c for c in ALL_FEATURES if c not in df.columns]
    if missing:
        raise ValueError(f"Missing required feature columns: {missing}")

    out = df.copy()
    for col in NUMERIC_FEATURES:
        out[col] = pd.to_numeric(out[col], errors="coerce")
        vals = out[col].to_numpy(dtype=float)
        if np.isinf(vals).any():
            raise ValueError(f"Non-finite (+/-inf) values in column {col}")
        if col in NON_NEGATIVE_FEATURES and np.nanmin(vals) < 0.0:
            raise ValueError(f"Negative values are invalid for column {col}")

    for col in CATEGORICAL_FEATURES:
        out[col] = out[col].fillna("UNKNOWN").astype(str)

    if require_targets:
        for tcol in ("actual_eta_mins", "actual_prep_mins", "is_delayed"):
            if tcol not in out.columns:
                raise ValueError(f"Missing target column: {tcol}")
    return out


def build_preprocessor() -> ColumnTransformer:
    """Build Scikit-learn ColumnTransformer fit strictly on training data."""
    num_pipe = Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="median")),
            ("scaler", StandardScaler()),
        ]
    )
    cat_pipe = Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="most_frequent")),
            ("onehot", OneHotEncoder(handle_unknown="ignore", sparse_output=False)),
        ]
    )
    return ColumnTransformer(
        transformers=[
            ("num", num_pipe, NUMERIC_FEATURES),
            ("cat", cat_pipe, CATEGORICAL_FEATURES),
        ],
        remainder="drop",
    )


def chronological_split(
    df: pd.DataFrame,
    *,
    train_frac: float = 0.70,
    val_frac: float = 0.15,
) -> tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame]:
    """Chronological train/val/test split by order_ts to prevent temporal data leakage."""
    if "order_ts" in df.columns:
        ordered = df.sort_values("order_ts", kind="mergesort").reset_index(drop=True)
    else:
        ordered = df.reset_index(drop=True)
    n = len(ordered)
    i_train = int(n * train_frac)
    i_val = int(n * (train_frac + val_frac))
    return ordered.iloc[:i_train].copy(), ordered.iloc[i_train:i_val].copy(), ordered.iloc[i_val:].copy()


DEFAULT_FEATURE_VALUES: dict[str, Any] = {
    "road_distance_km": 2.5,
    "rider_to_rest_km": 1.0,
    "baseline_routing_eta_mins": 10.0,
    "estimated_prep_mins": 10.0,
    "restaurant_hist_prep_std": 2.0,
    "rider_avg_speed_kmh": 22.0,
    "traffic_multiplier": 1.1,
    "hour_of_day": 13.0,
    "day_of_week": 2.0,
    "is_weekend": 0.0,
    "is_peak_hour": 1.0,
    "batch_size": 1.0,
    "route_stop_count": 2.0,
    "estimated_detour_km": 0.0,
    "rider_active_load": 0.0,
    "quoted_sla_mins": 26.0,
    "vehicle_type": "BIKE",
    "weather_condition": "CLEAR",
    "food_category": "BIRYANI",
}


def feature_dicts_to_dataframe(payloads: list[dict[str, Any]]) -> pd.DataFrame:
    """Convert a batch of feature dicts into one validated DataFrame with safe defaults."""
    rows: list[dict[str, Any]] = []
    for payload in payloads:
        row = {k: payload.get(k, DEFAULT_FEATURE_VALUES[k]) for k in ALL_FEATURES}
        for col in NUMERIC_FEATURES:
            if row[col] is None:
                row[col] = np.nan
        rows.append(row)
    return validate_feature_dataframe(pd.DataFrame(rows), require_targets=False)


def feature_dict_to_dataframe(payload: dict[str, Any]) -> pd.DataFrame:
    """Convert single API feature dictionary into validated 1-row DataFrame with safe defaults."""
    return feature_dicts_to_dataframe([payload])
