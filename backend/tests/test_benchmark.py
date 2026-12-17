from __future__ import annotations

from core.benchmark import run_benchmark_suite


def test_benchmark_runs_all_seven_scenarios_honestly():
    rows = run_benchmark_suite()
    scenarios = {row.scenario.split(" [")[0] for row in rows}
    assert scenarios == {
        "1_normal_traffic",
        "2_heavy_congestion",
        "3_alternative_routes",
        "4_blocked_road",
        "5_unreachable_destination",
        "6_four_plus_active_orders",
        "7_restrictive_freshness",
    }

    # Check A* matches Dijkstra optimality on normal traffic
    normal_d = next(r for r in rows if r.scenario == "1_normal_traffic" and r.algorithm == "DIJKSTRA")
    normal_a = next(r for r in rows if r.scenario == "1_normal_traffic" and r.algorithm == "A_STAR")
    assert normal_d.path_found is True
    assert normal_a.total_cost_mins == normal_d.total_cost_mins
    assert normal_a.cost_ratio_vs_dijkstra == 1.0

    # Check unreachable destination returns path_found=False across all 3 algorithms
    unreach = [r for r in rows if r.scenario == "5_unreachable_destination"]
    assert len(unreach) == 3
    assert all(not r.path_found for r in unreach)

    # Check dispatcher row exists for 4+ active orders scenario
    disp_rows = [r for r in rows if r.scenario.startswith("6_four_plus_active_orders [Dispatcher->")]
    assert len(disp_rows) == 1
    assert disp_rows[0].algorithm == "GREEDY_BEST_FIRST"
