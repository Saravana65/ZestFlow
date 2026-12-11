from __future__ import annotations

from dataclasses import dataclass
from typing import Optional

from core.graph import DirectedWeightedGraph
from core.graph_search import (
    SearchResult,
    a_star,
    dijkstra,
    greedy_best_first_search,
)
from core.heuristics import DEFAULT_UPPER_BOUND_SPEED_KMH
from models.responses import AlgorithmMode


@dataclass(frozen=True)
class DispatchOutcome:
    selected_algorithm: AlgorithmMode
    executed_algorithm: str
    fallback_used: bool
    search_result: SearchResult


class AlgorithmDispatcher:
    """
    Selects and genuinely executes graph search algorithms based on active zone load:
    - active_zone_orders < threshold -> A_STAR
    - active_zone_orders >= threshold -> GREEDY_BEST_FIRST (with A_STAR fallback on infeasible path)
    """

    def __init__(
        self,
        gbfs_order_threshold: int = 4,
        upper_bound_speed_kmh: float = DEFAULT_UPPER_BOUND_SPEED_KMH,
    ) -> None:
        if gbfs_order_threshold < 1:
            raise ValueError("gbfs_order_threshold must be >= 1")
        self.gbfs_order_threshold = gbfs_order_threshold
        self.upper_bound_speed_kmh = upper_bound_speed_kmh

    def select_algorithm(self, active_zone_orders: int) -> AlgorithmMode:
        if active_zone_orders >= self.gbfs_order_threshold:
            return AlgorithmMode.GREEDY_BEST_FIRST
        return AlgorithmMode.A_STAR

    def route_with_dispatch(
        self,
        graph: DirectedWeightedGraph,
        start_id: str,
        goal_id: str,
        active_zone_orders: int,
        freshness_deadline_mins: Optional[float] = None,
        already_elapsed_mins: float = 0.0,
        force_algorithm: Optional[str] = None,
    ) -> DispatchOutcome:
        selected_mode = self.select_algorithm(active_zone_orders)
        target_algo = force_algorithm or selected_mode.value

        if target_algo == "DIJKSTRA":
            result = dijkstra(
                graph=graph,
                start_id=start_id,
                goal_id=goal_id,
                freshness_deadline_mins=freshness_deadline_mins,
                already_elapsed_mins=already_elapsed_mins,
            )
            return DispatchOutcome(
                selected_algorithm=selected_mode,
                executed_algorithm="DIJKSTRA",
                fallback_used=False,
                search_result=result,
            )

        if target_algo == AlgorithmMode.GREEDY_BEST_FIRST.value:
            gbfs_res = greedy_best_first_search(
                graph=graph,
                start_id=start_id,
                goal_id=goal_id,
                upper_bound_speed_kmh=self.upper_bound_speed_kmh,
                freshness_deadline_mins=freshness_deadline_mins,
                already_elapsed_mins=already_elapsed_mins,
            )
            if gbfs_res.path_found and gbfs_res.freshness_feasible:
                return DispatchOutcome(
                    selected_algorithm=selected_mode,
                    executed_algorithm="GREEDY_BEST_FIRST",
                    fallback_used=False,
                    search_result=gbfs_res,
                )

            # Attempt valid A_STAR fallback when GBFS finds an infeasible or missing path
            astar_fallback = a_star(
                graph=graph,
                start_id=start_id,
                goal_id=goal_id,
                upper_bound_speed_kmh=self.upper_bound_speed_kmh,
                freshness_deadline_mins=freshness_deadline_mins,
                already_elapsed_mins=already_elapsed_mins,
            )
            if astar_fallback.path_found and astar_fallback.freshness_feasible:
                return DispatchOutcome(
                    selected_algorithm=selected_mode,
                    executed_algorithm="A_STAR",
                    fallback_used=True,
                    search_result=astar_fallback,
                )

            return DispatchOutcome(
                selected_algorithm=selected_mode,
                executed_algorithm="GREEDY_BEST_FIRST",
                fallback_used=False,
                search_result=gbfs_res,
            )

        astar_res = a_star(
            graph=graph,
            start_id=start_id,
            goal_id=goal_id,
            upper_bound_speed_kmh=self.upper_bound_speed_kmh,
            freshness_deadline_mins=freshness_deadline_mins,
            already_elapsed_mins=already_elapsed_mins,
        )
        return DispatchOutcome(
            selected_algorithm=selected_mode,
            executed_algorithm="A_STAR",
            fallback_used=False,
            search_result=astar_res,
        )
