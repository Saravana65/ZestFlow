from __future__ import annotations

import hashlib

# ==============================================================================
# PHASE 1 TEMPORARY SIMULATION FIXTURES
# ==============================================================================
# These hardcoded campus/restaurant coordinates are temporary Phase 1 fixtures
# used ONLY when SIM_DEMO_MODE=true and callers omit explicit coordinates.
# They do NOT represent live OpenStreetMap/Nominatim/OSRM data; real geocoding
# and street-routing integrations are deferred to Phase 2.
# ==============================================================================

DEMO_RESTAURANT_FIXTURES: dict[str, list[float]] = {
    "mehfil biryani": [17.5165, 78.6272],
    "campus tandoor hub": [17.5165, 78.6272],
    "pista house": [17.5120, 78.6220],
    "cream stone": [17.5080, 78.6180],
    "night canteen": [17.5190, 78.6295],
}

DEMO_DROP_FIXTURES: dict[str, list[float]] = {
    "hostel gate 2": [17.5230, 78.6338],
    "boys hostel gate 2": [17.5230, 78.6338],
    "girls hostel gate": [17.5280, 78.6390],
    "main academic block gate": [17.5210, 78.6310],
    "academic block c": [17.5210, 78.6310],
}

DEFAULT_DEMO_RESTAURANT_COORD: list[float] = [17.5165, 78.6272]
DEFAULT_DEMO_DROP_COORD: list[float] = [17.5230, 78.6338]


def _deterministic_campus_offset(seed_text: str, base_coord: list[float]) -> list[float]:
    digest = hashlib.sha256(seed_text.strip().lower().encode("utf-8")).digest()
    lat_delta = ((digest[0] / 255.0) - 0.5) * 0.012
    lon_delta = ((digest[1] / 255.0) - 0.5) * 0.012
    return [round(base_coord[0] + lat_delta, 6), round(base_coord[1] + lon_delta, 6)]


def build_interpolated_route(
    start_coord: list[float], end_coord: list[float], steps: int = 4
) -> list[list[float]]:
    """Build a multi-segment interpolated polyline between [lat, lon] endpoints."""
    return [
        [
            round(start_coord[0] + (end_coord[0] - start_coord[0]) * (i / steps), 6),
            round(start_coord[1] + (end_coord[1] - start_coord[1]) * (i / steps), 6),
        ]
        for i in range(steps + 1)
    ]


def resolve_demo_fixture_route(
    restaurant: str, location: str, food_item: str
) -> tuple[list[list[float]], float, float]:
    """
    Resolve temporary Phase 1 fixture route, default KPT, and default freshness limit
    for demo requests that omit explicit coordinates.
    """
    rest_norm = restaurant.strip().lower()
    loc_norm = location.strip().lower()

    start_coord = DEMO_RESTAURANT_FIXTURES.get(rest_norm)
    if start_coord is None:
        start_coord = _deterministic_campus_offset(rest_norm, DEFAULT_DEMO_RESTAURANT_COORD)

    end_coord = DEMO_DROP_FIXTURES.get(loc_norm)
    if end_coord is None:
        end_coord = _deterministic_campus_offset(loc_norm, DEFAULT_DEMO_DROP_COORD)

    if abs(start_coord[0] - end_coord[0]) < 1e-4 and abs(start_coord[1] - end_coord[1]) < 1e-4:
        end_coord = [round(end_coord[0] + 0.004, 6), round(end_coord[1] + 0.004, 6)]

    route_coords = build_interpolated_route(start_coord, end_coord, steps=4)

    item_lower = food_item.strip().lower()
    if any(word in item_lower for word in ("ice cream", "sundae", "gelato", "shake")):
        return route_coords, 4.0, 15.0
    if any(word in item_lower for word in ("dosa", "shawarma", "burger", "fries")):
        return route_coords, 6.0, 25.0
    return route_coords, 8.0, 30.0
