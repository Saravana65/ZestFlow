from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timedelta
from typing import Optional

from core.reviews import normalize_restaurant_slug
from models.scheduling import KitchenCapacityResponse


class KitchenCapacityError(Exception):
    """Raised when requested preparation window exceeds restaurant kitchen capacity."""

    def __init__(self, message: str, alternative_slots: Optional[list[str]] = None) -> None:
        super().__init__(message)
        self.alternative_slots = alternative_slots or []


def slot_bounds_for_time(dt: datetime, slot_minutes: int) -> tuple[str, datetime, datetime]:
    minute_bucket = (dt.minute // slot_minutes) * slot_minutes
    start = dt.replace(minute=minute_bucket, second=0, microsecond=0)
    end = start + timedelta(minutes=slot_minutes)
    return f"{start.isoformat()}", start, end


@dataclass
class RestaurantKitchenState:
    restaurant_id: str
    max_concurrent_capacity: int = 12
    slot_minutes: int = 15
    active_orders: set[str] = field(default_factory=set)
    waiting_orders: set[str] = field(default_factory=set)
    slot_reservations: dict[str, set[str]] = field(default_factory=dict)
    active_delay_mins: float = 0.0
    total_completed_orders: int = 0
    avg_prep_mins: float = 12.0


class KitchenCapacityManager:
    """
    Simulated restaurant kitchen capacity manager across configurable time windows (e.g. 15m slots).
    Capacities are simulation parameters unless external telemetry is available.
    """

    def __init__(
        self,
        default_capacity: int = 12,
        slot_minutes: int = 15,
    ) -> None:
        self.default_capacity = max(1, int(default_capacity))
        self.slot_minutes = max(5, int(slot_minutes))
        self._restaurants: dict[str, RestaurantKitchenState] = {}
        self._order_slot_map: dict[str, tuple[str, str]] = {}

    def configure_restaurant(
        self,
        restaurant: str,
        max_concurrent_capacity: int,
    ) -> RestaurantKitchenState:
        rid = normalize_restaurant_slug(restaurant)
        st = self.get_or_create_restaurant(restaurant)
        st.max_concurrent_capacity = max(1, int(max_concurrent_capacity))
        return st

    def get_or_create_restaurant(self, restaurant: str) -> RestaurantKitchenState:
        rid = normalize_restaurant_slug(restaurant)
        st = self._restaurants.get(rid)
        if st is None:
            st = RestaurantKitchenState(
                restaurant_id=rid,
                max_concurrent_capacity=self.default_capacity,
                slot_minutes=self.slot_minutes,
            )
            self._restaurants[rid] = st
        return st

    def slot_key(self, dt: datetime) -> str:
        key, _, _ = slot_bounds_for_time(dt, self.slot_minutes)
        return key

    def get_slot_load(self, restaurant: str, dt: datetime) -> int:
        st = self.get_or_create_restaurant(restaurant)
        key = self.slot_key(dt)
        return len(st.slot_reservations.get(key, set()))

    def find_alternative_slots(
        self,
        restaurant: str,
        desired_kot_dt: datetime,
        max_candidates: int = 4,
        search_windows: int = 8,
    ) -> list[str]:
        st = self.get_or_create_restaurant(restaurant)
        alternatives: list[str] = []
        # Check forward windows first, then slightly earlier windows if still viable
        offsets = [i for i in range(1, search_windows + 1)] + [-1, -2]
        for offset in offsets:
            cand_dt = desired_kot_dt + timedelta(minutes=offset * self.slot_minutes)
            key = self.slot_key(cand_dt)
            load = len(st.slot_reservations.get(key, set()))
            if load < st.max_concurrent_capacity and key not in alternatives:
                alternatives.append(key)
            if len(alternatives) >= max_candidates:
                break
        return alternatives

    def can_reserve_slot(self, restaurant: str, kot_dt: datetime, order_id: Optional[str] = None) -> bool:
        st = self.get_or_create_restaurant(restaurant)
        key = self.slot_key(kot_dt)
        members = st.slot_reservations.get(key, set())
        if order_id and order_id in members:
            return True
        return len(members) < st.max_concurrent_capacity

    def reserve_slot(
        self,
        restaurant: str,
        kot_dt: datetime,
        order_id: str,
        mark_active: bool = False,
    ) -> str:
        st = self.get_or_create_restaurant(restaurant)
        key = self.slot_key(kot_dt)
        existing = self._order_slot_map.get(order_id)
        if existing is not None:
            old_rid, old_key = existing
            if old_rid == st.restaurant_id and old_key == key:
                if mark_active:
                    st.active_orders.add(order_id)
                return key
            self.release_order(order_id)

        members = st.slot_reservations.setdefault(key, set())
        if len(members) >= st.max_concurrent_capacity and order_id not in members:
            alts = self.find_alternative_slots(restaurant, kot_dt)
            raise KitchenCapacityError(
                f"Kitchen capacity reached ({len(members)}/{st.max_concurrent_capacity}) for "
                f"{st.restaurant_id} in slot {key}",
                alternative_slots=alts,
            )
        members.add(order_id)
        self._order_slot_map[order_id] = (st.restaurant_id, key)
        if mark_active:
            st.active_orders.add(order_id)
        else:
            st.waiting_orders.add(order_id)
        return key

    def mark_kot_fired(self, restaurant: str, order_id: str) -> None:
        st = self.get_or_create_restaurant(restaurant)
        st.waiting_orders.discard(order_id)
        st.active_orders.add(order_id)

    def mark_order_completed(self, restaurant: str, order_id: str, actual_kpt_mins: Optional[float] = None) -> None:
        st = self.get_or_create_restaurant(restaurant)
        st.waiting_orders.discard(order_id)
        st.active_orders.discard(order_id)
        st.total_completed_orders += 1
        if actual_kpt_mins is not None and actual_kpt_mins >= 0.0:
            n = st.total_completed_orders
            st.avg_prep_mins = round(((st.avg_prep_mins * (n - 1)) + actual_kpt_mins) / n, 2)
        self.release_order(order_id)

    def release_order(self, order_id: str) -> None:
        mapping = self._order_slot_map.pop(order_id, None)
        if mapping is None:
            return
        rid, key = mapping
        st = self._restaurants.get(rid)
        if st is None:
            return
        if key in st.slot_reservations:
            st.slot_reservations[key].discard(order_id)
            if not st.slot_reservations[key]:
                st.slot_reservations.pop(key, None)
        st.active_orders.discard(order_id)
        st.waiting_orders.discard(order_id)

    def record_kitchen_delay(self, restaurant: str, delay_minutes: float) -> None:
        st = self.get_or_create_restaurant(restaurant)
        st.active_delay_mins = round(st.active_delay_mins + max(0.0, delay_minutes), 2)

    def get_status(self, restaurant: str, slot_dt: datetime) -> KitchenCapacityResponse:
        st = self.get_or_create_restaurant(restaurant)
        key = self.slot_key(slot_dt)
        slot_load = len(st.slot_reservations.get(key, set()))
        avail = max(0, st.max_concurrent_capacity - slot_load)
        rate = round((st.max_concurrent_capacity / max(1.0, st.avg_prep_mins)) * 60.0, 2)
        return KitchenCapacityResponse(
            restaurant_id=st.restaurant_id,
            slot_key=key,
            slot_minutes=st.slot_minutes,
            max_concurrent_capacity=st.max_concurrent_capacity,
            active_kitchen_orders=len(st.active_orders),
            waiting_kitchen_orders=len(st.waiting_orders),
            scheduled_workload=slot_load,
            available_slots=avail,
            kitchen_delay_active_mins=st.active_delay_mins,
            estimated_processing_rate_per_hr=rate,
            is_simulation_parameter=True,
        )

    def reset(self) -> None:
        for st in self._restaurants.values():
            st.active_orders.clear()
            st.waiting_orders.clear()
            st.slot_reservations.clear()
            st.active_delay_mins = 0.0
        self._order_slot_map.clear()
