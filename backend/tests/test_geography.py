from __future__ import annotations

import math

import pytest

from core.geography import (
    CAMPUS_CENTER,
    cluster_points_by_proximity,
    compute_bearing,
    from_osrm_geojson_line,
    from_osrm_lon_lat,
    haversine_km,
    identify_campus_gate,
    is_within_campus_radius,
    match_pickup_and_dropoff,
    to_osrm_lon_lat,
    validate_lat_lon,
)


def test_coordinate_validation_and_conversions():
    assert validate_lat_lon(17.5165, 78.6272) == (17.5165, 78.6272)
    assert to_osrm_lon_lat([17.5165, 78.6272]) == (78.6272, 17.5165)
    assert from_osrm_lon_lat([78.6272, 17.5165]) == [17.5165, 78.6272]

    converted = from_osrm_geojson_line([[78.6272, 17.5165], [78.6338, 17.5230]])
    assert converted == [[17.5165, 78.6272], [17.5230, 78.6338]]

    with pytest.raises(ValueError):
        validate_lat_lon(91.0, 78.0)
    with pytest.raises(ValueError):
        validate_lat_lon(17.0, -181.0)
    with pytest.raises(ValueError):
        validate_lat_lon(math.nan, 78.0)
    with pytest.raises(ValueError):
        validate_lat_lon(True, 78.0)  # type: ignore[arg-type]
    with pytest.raises(ValueError):
        from_osrm_geojson_line([[78.6272, 17.5165]])


def test_campus_gate_identification_and_proximity():
    gate = identify_campus_gate("Hostel Gate 2")
    assert gate is not None
    assert gate.canonical_name == "Hostel Gate 2"
    assert is_within_campus_radius([gate.lat, gate.lon], CAMPUS_CENTER, 10.0)

    assert identify_campus_gate("Secunderabad Railway Station") is None

    dist = haversine_km(17.5165, 78.6272, 17.5230, 78.6338)
    assert 0.8 < dist < 1.2
    bearing = compute_bearing(17.5165, 78.6272, 17.5230, 78.6338)
    assert 0.0 <= bearing < 360.0

    assert match_pickup_and_dropoff(
        [17.5165, 78.6272], [17.5230, 78.6338],
        [17.5166, 78.6273], [17.5231, 78.6339],
    )
    assert not match_pickup_and_dropoff(
        [17.5165, 78.6272], [17.5230, 78.6338],
        [17.4500, 78.5000], [17.5230, 78.6338],
    )

    items = [
        {"id": 1, "coord": [17.5230, 78.6338]},
        {"id": 2, "coord": [17.5232, 78.6339]},
        {"id": 3, "coord": [17.4500, 78.5000]},
    ]
    clusters = cluster_points_by_proximity(items, lambda x: x["coord"], radius_km=0.5)
    assert len(clusters) == 2
    assert len(clusters[0]) == 2
