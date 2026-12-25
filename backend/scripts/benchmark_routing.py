"""Reproducible Routing Algorithm Benchmark (ZestFlow 3.0 Phase 3).

Compares Dijkstra, A*, GBFS, Bidirectional Dijkstra, Bidirectional A*, and ALT
on identical synthetic road-like graphs (100, 1,000, 10,000, 50,000 nodes) and
the Hyderabad campus fixture, reporting median/P95 latency, nodes explored,
optimality gap against Dijkstra, ALT preprocessing time, and peak memory.
"""
from __future__ import annotations

import argparse
import math
import random
import statistics
import tracemalloc

from core.advanced_routing import ALTIndex, alt_astar, bidirectional_astar, bidirectional_dijkstra
from core.graph_search import a_star, dijkstra, greedy_best_first_search
from core.road_network import build_hyderabad_campus_road_network, generate_synthetic_road_graph


def _percentile(vals: list[float], p: float) -> float:
    s = sorted(vals)
    return s[min(len(s) - 1, max(0, math.ceil((p / 100.0) * len(s)) - 1))]


def benchmark_graph(g, pairs: list[tuple[str, str]], *, run_alt: bool = True) -> None:
    alt_idx = ALTIndex(g, num_landmarks=6) if run_alt else None
    print(f"\n=== Graph: {g.graph_version} (V={len(g.nodes)}, E={g.edge_count()}, pairs={len(pairs)}) ===")
    if alt_idx is not None:
        print(f"ALT preprocessing (6 landmarks): {alt_idx.preprocessing_ms:.2f} ms")

    algos = ["DIJKSTRA", "A_STAR", "GBFS", "BI_DIJKSTRA", "BI_A_STAR"]
    if alt_idx is not None:
        algos.append("ALT")

    baselines = [dijkstra(g, s, t).total_cost_mins for s, t in pairs]

    for algo in algos:
        times: list[float] = []
        explored: list[int] = []
        gaps: list[float] = []
        tracemalloc.start()
        for (s, t), base_cost in zip(pairs, baselines):
            if algo == "DIJKSTRA":
                r = dijkstra(g, s, t)
                cost, exp, ms = r.total_cost_mins, r.nodes_explored, r.execution_time_ms
            elif algo == "A_STAR":
                r = a_star(g, s, t)
                cost, exp, ms = r.total_cost_mins, r.nodes_explored, r.execution_time_ms
            elif algo == "GBFS":
                r = greedy_best_first_search(g, s, t)
                cost, exp, ms = r.total_cost_mins, r.nodes_explored, r.execution_time_ms
            elif algo == "BI_DIJKSTRA":
                r = bidirectional_dijkstra(g, s, t)
                cost, exp, ms = r.objective_cost, r.nodes_explored, r.execution_time_ms
            elif algo == "BI_A_STAR":
                r = bidirectional_astar(g, s, t)
                cost, exp, ms = r.objective_cost, r.nodes_explored, r.execution_time_ms
            else:
                assert alt_idx is not None
                r = alt_astar(g, alt_idx, s, t)
                cost, exp, ms = r.objective_cost, r.nodes_explored, r.execution_time_ms
            times.append(ms)
            explored.append(exp)
            gaps.append(0.0 if base_cost <= 0 else max(0.0, (cost - base_cost) / base_cost * 100.0))
        _, peak_mem = tracemalloc.get_traced_memory()
        tracemalloc.stop()
        print(
            f"  {algo:12s} | median={statistics.median(times):7.3f}ms | "
            f"p95={_percentile(times, 95):7.3f}ms | mean_nodes={statistics.mean(explored):8.1f} | "
            f"max_gap={max(gaps):5.2f}% | peak_mem={peak_mem / 1024:.1f}KiB"
        )


def main() -> int:
    parser = argparse.ArgumentParser(description="Run Phase 3 routing benchmarks.")
    parser.add_argument("--sizes", nargs="+", type=int, default=[100, 1000, 10000, 50000])
    parser.add_argument("--queries", type=int, default=12)
    args = parser.parse_args()

    rng = random.Random(42)

    campus = build_hyderabad_campus_road_network()
    c_nodes = list(campus.nodes.keys())
    c_pairs = [(rng.choice(c_nodes), rng.choice(c_nodes)) for _ in range(args.queries)]
    benchmark_graph(campus, c_pairs, run_alt=True)

    for n in args.sizes:
        g = generate_synthetic_road_graph(n, seed=42)
        nodes = list(g.nodes.keys())
        pairs = [(rng.choice(nodes), rng.choice(nodes)) for _ in range(args.queries)]
        # ALT preprocessing on 50,000 nodes runs 12 full SSSPs; keep enabled up to 10,000 nodes
        benchmark_graph(g, pairs, run_alt=(n <= 10000))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
