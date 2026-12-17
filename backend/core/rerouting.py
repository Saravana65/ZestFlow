from __future__ import annotations

from dataclasses import dataclass
from typing import Optional

from core.dispatcher import AlgorithmDispatcher
from core.graph import DirectedWeightedGraph
from models.environment import RerouteDecision
from models.responses import RiderState


@dataclass(frozen=True)
class ReroutingConfig:
    enabled: bool = True
    min_improvement_percent: float = 10.0
    cooldown_seconds: float = 60.0


class DynamicReroutingEngine:
    """
    Evaluates alternative feasible graph paths from the rider's current anchor position
    when congestion spikes or road closures occur. Enforces cooldowns, preserves already
    travelled segments/completed stops, avoids teleportation, and increments route_version
    strictly when route geometry genuinely changes.
    """

    def __init__(
        self,
        dispatcher: AlgorithmDispatcher,
        config: Optional[ReroutingConfig] = None,
    ) -> None:
        self.dispatcher = dispatcher
        self.config = config or ReroutingConfig()
        self._last_reroute_ts: dict[str, float] = {}

    def can_reroute(self, rider_id: str, now_ts: float, force_on_closure: bool = False) -> bool:
        if not self.config.enabled:
            return False
        if force_on_closure:
            return True
        last = self._last_reroute_ts.get(rider_id, -1e12)
        return (now_ts - last) >= self.config.cooldown_seconds

    def evaluate_and_reroute(
        self,
        rider_id: str,
        rider_state: RiderState,
        route_version: int,
        route_coords: list[list[float]],
        seg_distances_m: list[float],
        seg_durations_s: list[float],
        seg_multipliers: list[float],
        current_seg_idx: int,
        graph: Optional[DirectedWeightedGraph],
        node_path: list[str],
        active_zone_orders: int,
        now_ts: float,
        freshness_deadline_mins: Optional[float] = None,
        road_blocked: bool = False,
        preserved_completed_stops: int = 0,
    ) -> tuple[
        RerouteDecision,
        list[list[float]],
        list[float],
        list[float],
        list[float],
        list[str],
        str,
    ]:
        current_rem_s = sum(
            seg_durations_s[i] * max(1.0, seg_multipliers[i])
            for i in range(min(current_seg_idx, len(seg_durations_s)), len(seg_durations_s))
        )
        current_rem_mins = round(current_rem_s / 60.0, 2)

        if (
            graph is None
            or not graph.street_rerouting_supported
            or len(node_path) != len(route_coords)
            or len(node_path) < 2
        ):
            return (
                RerouteDecision(
                    rider_id=rider_id,
                    rerouted=False,
                    reason="Graph does not provide alternative street-level connectivity; retaining current route",
                    old_route_version=route_version,
                    new_route_version=route_version,
                    old_eta_mins=current_rem_mins,
                    new_eta_mins=current_rem_mins,
                    preserved_completed_stops=preserved_completed_stops,
                    no_alternative_available=True,
                ),
                route_coords,
                seg_distances_m,
                seg_durations_s,
                seg_multipliers,
                node_path,
                "A_STAR",
            )

        if not self.can_reroute(rider_id, now_ts, force_on_closure=road_blocked):
            return (
                RerouteDecision(
                    rider_id=rider_id,
                    rerouted=False,
                    reason="Rerouting skipped due to stability cooldown period",
                    old_route_version=route_version,
                    new_route_version=route_version,
                    old_eta_mins=current_rem_mins,
                    new_eta_mins=current_rem_mins,
                    preserved_completed_stops=preserved_completed_stops,
                    cooldown_blocked=True,
                ),
                route_coords,
                seg_distances_m,
                seg_durations_s,
                seg_multipliers,
                node_path,
                "A_STAR",
            )

        anchor_idx = (
            0
            if rider_state in (RiderState.EN_ROUTE_TO_PICKUP, RiderState.RIDER_WAITING_AT_RESTAURANT)
            else min(current_seg_idx + 1, len(node_path) - 1)
        )
        if anchor_idx >= len(node_path) - 1:
            return (
                RerouteDecision(
                    rider_id=rider_id,
                    rerouted=False,
                    reason="Rider is on the final segment; no alternative suffix possible",
                    old_route_version=route_version,
                    new_route_version=route_version,
                    old_eta_mins=current_rem_mins,
                    new_eta_mins=current_rem_mins,
                    preserved_completed_stops=preserved_completed_stops,
                    no_alternative_available=True,
                ),
                route_coords,
                seg_distances_m,
                seg_durations_s,
                seg_multipliers,
                node_path,
                "A_STAR",
            )

        # Evaluate elapsed vs remaining suffix at anchor_idx
        anchor_rem_mins = sum(
            seg_durations_s[i] * max(1.0, seg_multipliers[i])
            for i in range(anchor_idx, len(seg_durations_s))
        ) / 60.0

        anchor_node = node_path[anchor_idx]
        goal_node = node_path[-1]
        outcome = self.dispatcher.route_with_dispatch(
            graph=graph,
            start_id=anchor_node,
            goal_id=goal_node,
            active_zone_orders=active_zone_orders,
            freshness_deadline_mins=freshness_deadline_mins,
        )
        sr = outcome.search_result
        algo_name = str(getattr(outcome.executed_algorithm, "value", outcome.executed_algorithm))
        if not sr.path_found or not sr.edges:
            return (
                RerouteDecision(
                    rider_id=rider_id,
                    rerouted=False,
                    reason="No feasible alternative graph path exists within constraints",
                    old_route_version=route_version,
                    new_route_version=route_version,
                    old_eta_mins=current_rem_mins,
                    new_eta_mins=current_rem_mins,
                    executed_algorithm=algo_name,
                    preserved_completed_stops=preserved_completed_stops,
                    no_alternative_available=True,
                ),
                route_coords,
                seg_distances_m,
                seg_durations_s,
                seg_multipliers,
                node_path,
                algo_name,
            )

        improvement_pct = (
            ((anchor_rem_mins - sr.total_cost_mins) / anchor_rem_mins) * 100.0
            if anchor_rem_mins > 1e-6
            else 0.0
        )
        new_suffix_nodes = sr.node_path
        geometry_changed = new_suffix_nodes != node_path[anchor_idx:]
        if not geometry_changed or (not road_blocked and improvement_pct < self.config.min_improvement_percent):
            return (
                RerouteDecision(
                    rider_id=rider_id,
                    rerouted=False,
                    reason=(
                        f"Alternative improvement ({round(improvement_pct, 1)}%) below "
                        f"threshold ({self.config.min_improvement_percent}%)"
                    ),
                    old_route_version=route_version,
                    new_route_version=route_version,
                    old_eta_mins=current_rem_mins,
                    new_eta_mins=current_rem_mins,
                    improvement_pct=round(max(0.0, improvement_pct), 2),
                    executed_algorithm=algo_name,
                    preserved_completed_stops=preserved_completed_stops,
                ),
                route_coords,
                seg_distances_m,
                seg_durations_s,
                seg_multipliers,
                node_path,
                algo_name,
            )

        # Splice preserved travelled prefix [0..anchor_idx] with newly selected suffix
        prefix_coords = [list(pt) for pt in route_coords[: anchor_idx + 1]]
        prefix_dists = list(seg_distances_m[:anchor_idx])
        prefix_durs = list(seg_durations_s[:anchor_idx])
        prefix_mults = list(seg_multipliers[:anchor_idx])
        prefix_nodes = list(node_path[:anchor_idx])

        tail_coords, tail_dists, tail_durs, tail_mults = graph.stitch_edge_geometry(sr.edges)
        if len(tail_coords) < 2:
            tail_coords = [[graph.nodes[sr.edges[0].from_node].lat, graph.nodes[sr.edges[0].from_node].lon]]
            tail_dists = []
            tail_durs = []
            tail_mults = []
            for edge in sr.edges:
                n_to = graph.nodes[edge.to_node]
                tail_coords.append([n_to.lat, n_to.lon])
                tail_dists.append(float(edge.distance_meters))
                tail_durs.append(float(edge.base_duration_seconds))
                tail_mults.append(float(edge.traffic_multiplier))

        new_coords = prefix_coords + [list(pt) for pt in tail_coords[1:]]
        new_dists = prefix_dists + list(tail_dists)
        new_durs = prefix_durs + list(tail_durs)
        new_mults = prefix_mults + list(tail_mults)
        new_nodes = prefix_nodes + list(new_suffix_nodes)
        new_rem_mins = round(
            sum(
                new_durs[i] * max(1.0, new_mults[i])
                for i in range(min(current_seg_idx, len(new_durs)), len(new_durs))
            )
            / 60.0,
            2,
        )
        new_version = route_version + 1
        self._last_reroute_ts[rider_id] = now_ts

        return (
            RerouteDecision(
                rider_id=rider_id,
                rerouted=True,
                reason=f"Rerouted via {algo_name} saving {round(anchor_rem_mins - sr.total_cost_mins, 2)}m",
                old_route_version=route_version,
                new_route_version=new_version,
                old_eta_mins=current_rem_mins,
                new_eta_mins=new_rem_mins,
                improvement_pct=round(max(0.0, improvement_pct), 2),
                executed_algorithm=algo_name,
                preserved_completed_stops=preserved_completed_stops,
            ),
            new_coords,
            new_dists,
            new_durs,
            new_mults,
            new_nodes,
            algo_name,
        )

    def reset(self) -> None:
        self._last_reroute_ts.clear()
