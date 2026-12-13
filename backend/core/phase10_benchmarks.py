from __future__ import annotations

import asyncio
from dataclasses import asdict
from datetime import datetime
import json
import time
import tracemalloc
from typing import Any

from config import IST_TZ
from core.benchmark import run_benchmark_suite
from core.graph import DirectedWeightedGraph
from core.graph_search import a_star, dijkstra, greedy_best_first_search
from core.pooling_benchmark import _evaluate_scenario, _make_order


def build_grid_road_graph(side: int) -> tuple[DirectedWeightedGraph, str, str]:
    """
    Build a directed synthetic campus grid road network with (side x side) nodes,
    varying segment lengths and speed corridors for scaling benchmarks.
    """
    g = DirectedWeightedGraph(graph_type="synthetic_test_graph", street_rerouting_supported=True)
    base_lat, base_lon = 17.5050, 78.6150
    step_deg = 0.0022

    for r in range(side):
        for c in range(side):
            nid = f"N_{r}_{c}"
            g.add_node(nid, base_lat + r * step_deg, base_lon + c * step_deg, kind="intersection", label=nid)

    for r in range(side):
        for c in range(side):
            u = f"N_{r}_{c}"
            # East edge
            if c + 1 < side:
                v = f"N_{r}_{c + 1}"
                dist_m = 240.0 + ((r * 3 + c) % 5) * 35.0
                dur_s = dist_m / (28.0 / 3.6)
                g.add_edge(u, v, distance_meters=dist_m, base_duration_seconds=dur_s, traffic_multiplier=1.0 + ((r + c) % 3) * 0.2)
            # North edge
            if r + 1 < side:
                v = f"N_{r + 1}_{c}"
                dist_m = 250.0 + ((r + c * 2) % 4) * 40.0
                dur_s = dist_m / (25.0 / 3.6)
                g.add_edge(u, v, distance_meters=dist_m, base_duration_seconds=dur_s, traffic_multiplier=1.0 + (r % 2) * 0.25)

    return g, "N_0_0", f"N_{side - 1}_{side - 1}"


def run_routing_scaling_benchmarks() -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    for side in (4, 8, 12):
        g, start_id, goal_id = build_grid_road_graph(side)
        node_count = side * side
        dijk_cost = None

        for algo_name, fn in (
            ("DIJKSTRA", lambda: dijkstra(g, start_id, goal_id)),
            ("A_STAR", lambda: a_star(g, start_id, goal_id)),
            ("GREEDY_BEST_FIRST", lambda: greedy_best_first_search(g, start_id, goal_id)),
        ):
            tracemalloc.start()
            res = fn()
            _, peak_bytes = tracemalloc.get_traced_memory()
            tracemalloc.stop()
            if algo_name == "DIJKSTRA" and res.path_found:
                dijk_cost = res.total_cost_mins
            ratio = (
                round(res.total_cost_mins / dijk_cost, 3)
                if (dijk_cost and dijk_cost > 0 and res.path_found)
                else None
            )
            rows.append(
                {
                    "graph_nodes": node_count,
                    "graph_type": "synthetic_grid_graph",
                    "algorithm": algo_name,
                    "path_found": res.path_found,
                    "nodes_explored": res.nodes_explored,
                    "path_distance_m": res.total_distance_meters,
                    "travel_time_mins": res.total_cost_mins,
                    "total_cost_mins": res.total_cost_mins,
                    "cost_ratio_vs_dijkstra": ratio,
                    "execution_time_ms": res.execution_time_ms,
                    "peak_mem_kb": round(peak_bytes / 1024.0, 2),
                }
            )
    return rows


async def run_pooling_scale_benchmarks() -> list[dict[str, Any]]:
    now = datetime(2026, 12, 12, 12, 30, 0, tzinfo=IST_TZ)
    rest_coords = [
        ("Mehfil", [17.5165, 78.6272]),
        ("Pista House", [17.5172, 78.6280]),
        ("Campus Tandoor", [17.5168, 78.6275]),
    ]
    gate_coords = [
        ("Hostel Gate 2", [17.5230, 78.6338]),
        ("Girls Hostel Gate", [17.5218, 78.6325]),
        ("Main Academic Gate", [17.5205, 78.6312]),
    ]
    dishes = ["Chicken Dum Biryani", "Paneer Pizza", "Veg Burger", "Mutton Biryani"]

    out: list[dict[str, Any]] = []
    for n in (2, 5, 10, 20, 50, 100):
        orders = [
            _make_order(
                idx=i,
                rest_name=rest_coords[i % len(rest_coords)][0],
                food_item=dishes[i % len(dishes)],
                loc_name=gate_coords[i % len(gate_coords)][0],
                rest_coord=rest_coords[i % len(rest_coords)][1],
                drop_coord=gate_coords[i % len(gate_coords)][1],
                now=now,
            )
            for i in range(1, n + 1)
        ]
        t0 = time.perf_counter()
        row = await _evaluate_scenario(f"scale_{n}_orders", orders, now, traffic_factor=1.0)
        wall_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        d = asdict(row)
        d["wall_time_ms"] = wall_ms
        d["utilization_orders_per_rider"] = round(row.order_count / max(1, row.pooled_riders_used), 2)
        d["acceptance_rate_pct"] = round(
            (row.pooling_accepted / max(1, row.pooling_accepted + row.pooling_rejected)) * 100.0,
            1,
        )
        out.append(d)
    return out


async def run_all_phase10_benchmarks() -> dict[str, Any]:
    campus_routing = [asdict(r) for r in run_benchmark_suite()]
    grid_scaling = run_routing_scaling_benchmarks()
    pooling_scaling = await run_pooling_scale_benchmarks()
    return {
        "campus_routing_benchmarks": campus_routing,
        "grid_routing_scaling": grid_scaling,
        "pooling_scaling": pooling_scaling,
    }


def main() -> None:
    report = asyncio.run(run_all_phase10_benchmarks())
    print("=== CAMPUS ROUTING BENCHMARK ===")
    for r in report["campus_routing_benchmarks"]:
        print(
            f"{r['scenario']} | {r['algorithm']} | found={r['path_found']} feas={r['feasible']} "
            f"| dist={r['path_distance_m']}m | time={r['travel_time_mins']}m | cost={r['total_cost_mins']}m "
            f"| ratio={r['cost_ratio_vs_dijkstra']} | nodes={r['nodes_explored']} | ms={r['execution_time_ms']}"
        )
    print("\n=== GRID ROUTING SCALING (16 / 64 / 144 nodes) ===")
    for r in report["grid_routing_scaling"]:
        print(
            f"nodes={r['graph_nodes']} | {r['algorithm']} | explored={r['nodes_explored']} "
            f"| cost={r['total_cost_mins']}m | ratio={r['cost_ratio_vs_dijkstra']} "
            f"| ms={r['execution_time_ms']} | mem={r['peak_mem_kb']}KB"
        )
    print("\n=== POOLING SCALING (2 / 5 / 10 / 20 / 50 / 100 orders) ===")
    for r in report["pooling_scaling"]:
        print(
            f"orders={r['order_count']} | riders={r['ind_riders_used']}->{r['pooled_riders_used']} "
            f"| dist={r['ind_distance_km']}->{r['pooled_distance_km']}km ({r['distance_reduction_pct']}%) "
            f"| avg_eta={r['avg_order_eta_mins']}m | max_delay={r['max_order_delay_mins']}m "
            f"| viol={r['freshness_violations']} | util={r['utilization_orders_per_rider']} | acc={r['acceptance_rate_pct']}% "
            f"| cost={r['ind_cost_inr']}->{r['pooled_cost_inr']} | save=INR {r['simulated_savings_inr']} | wall={r['wall_time_ms']}ms"
        )


if __name__ == "__main__":
    main()
