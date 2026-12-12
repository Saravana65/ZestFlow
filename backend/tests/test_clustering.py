from __future__ import annotations

from core.clustering import (
    ClusterOrderPoint,
    ClusteringConfig,
    cluster_orders_by_hostel_gate,
    cluster_orders_by_restaurant_proximity,
    filter_campus_zone_orders,
    find_geographic_pool_candidates,
)


def test_hostel_gate_and_restaurant_clustering():
    orders = [
        ClusterOrderPoint("O1", "Mehfil", "Hostel Gate 2", [17.5165, 78.6272], [17.5230, 78.6338]),
        ClusterOrderPoint("O2", "Pista", "Boys Hostel Gate 2", [17.5169, 78.6275], [17.5232, 78.6340]),
        ClusterOrderPoint("O3", "FarRest", "Far Gate", [17.4500, 78.5000], [17.4600, 78.5100]),
    ]

    campus_only = filter_campus_zone_orders(orders, radius_km=10.0)
    assert [o.order_id for o in campus_only] == ["O1", "O2"]

    gate_clusters = cluster_orders_by_hostel_gate(orders, gate_radius_km=0.5)
    assert len(gate_clusters) == 2
    assert gate_clusters[0].order_ids == ["O1", "O2"]

    rest_clusters = cluster_orders_by_restaurant_proximity(orders, restaurant_radius_km=0.5)
    assert len(rest_clusters) == 2
    assert rest_clusters[0].order_ids == ["O1", "O2"]

    candidates = find_geographic_pool_candidates(
        orders[0], orders[1:], config=ClusteringConfig(gate_cluster_radius_km=0.6, restaurant_cluster_radius_km=0.6)
    )
    assert candidates == ["O2"]
