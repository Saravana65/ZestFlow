from __future__ import annotations

import asyncio
from datetime import datetime, timedelta
from typing import Optional

from core.kitchen_capacity import KitchenCapacityManager, slot_bounds_for_time
from models.scheduling import (
    DEFAULT_CAMPUS_BREAK_PROFILES,
    CampusBreakProfile,
    DeliverySlotInfo,
)


class DeliverySlotConflictError(Exception):
    """Raised when a delivery slot has no remaining kitchen or rider capacity."""

    def __init__(self, message: str, alternative_slots: Optional[list[str]] = None) -> None:
        super().__init__(message)
        self.alternative_slots = alternative_slots or []


def match_campus_break(
    target_dt: datetime,
    break_profiles: tuple[CampusBreakProfile, ...] = DEFAULT_CAMPUS_BREAK_PROFILES,
) -> Optional[CampusBreakProfile]:
    mins = target_dt.hour * 60 + target_dt.minute
    for profile in break_profiles:
        start_m = profile.start_hour * 60 + profile.start_minute
        end_m = profile.end_hour * 60 + profile.end_minute
        if start_m <= mins <= end_m:
            return profile
    return None


class DeliverySlotManager:
    """
    Concurrent-safe campus delivery slot manager coordinating delivery demand,
    kitchen capacity, and rider fleet capacity over configurable slot intervals.
    """

    def __init__(
        self,
        kitchen_capacity: KitchenCapacityManager,
        slot_minutes: int = 15,
        default_rider_slot_capacity: int = 15,
        break_profiles: tuple[CampusBreakProfile, ...] = DEFAULT_CAMPUS_BREAK_PROFILES,
    ) -> None:
        self.kitchen_capacity = kitchen_capacity
        self.slot_minutes = max(5, int(slot_minutes))
        self.default_rider_slot_capacity = max(1, int(default_rider_slot_capacity))
        self.break_profiles = break_profiles
        self._lock = asyncio.Lock()
        self._slot_reservations: dict[str, set[str]] = {}
        self._order_to_slot: dict[str, str] = {}

    def slot_key(self, target_dt: datetime) -> tuple[str, datetime, datetime]:
        return slot_bounds_for_time(target_dt, self.slot_minutes)

    def set_slot_capacity(self, capacity: int) -> None:
        self.default_rider_slot_capacity = max(1, int(capacity))

    async def reserve_slot(
        self,
        order_id: str,
        restaurant: str,
        target_dt: datetime,
        kot_dt: datetime,
        mark_kitchen_active: bool = False,
        rider_capacity_override: Optional[int] = None,
    ) -> tuple[str, str]:
        """
        Atomically reserve both the delivery window and corresponding kitchen prep slot.
        Protected by asyncio.Lock so concurrent requests cannot double-book final capacity.
        """
        async with self._lock:
            d_key, _, _ = self.slot_key(target_dt)
            cap = (
                max(1, int(rider_capacity_override))
                if rider_capacity_override is not None
                else self.default_rider_slot_capacity
            )

            # Release prior reservation if rescheduling this order
            prev_slot = self._order_to_slot.get(order_id)
            if prev_slot is not None and prev_slot != d_key and prev_slot in self._slot_reservations:
                self._slot_reservations[prev_slot].discard(order_id)
                if not self._slot_reservations[prev_slot]:
                    self._slot_reservations.pop(prev_slot, None)

            members = self._slot_reservations.setdefault(d_key, set())
            if len(members) >= cap and order_id not in members:
                alts = self._find_alternative_delivery_slots(target_dt, restaurant, kot_dt, cap)
                raise DeliverySlotConflictError(
                    f"Delivery slot {d_key} is full ({len(members)}/{cap})",
                    alternative_slots=alts,
                )

            # Reserve kitchen prep slot before finalizing delivery slot
            try:
                k_key = self.kitchen_capacity.reserve_slot(
                    restaurant=restaurant,
                    kot_dt=kot_dt,
                    order_id=order_id,
                    mark_active=mark_kitchen_active,
                )
            except Exception as exc:
                if not members:
                    self._slot_reservations.pop(d_key, None)
                raise DeliverySlotConflictError(
                    str(exc),
                    alternative_slots=getattr(exc, "alternative_slots", []),
                ) from exc

            members.add(order_id)
            self._order_to_slot[order_id] = d_key
            return d_key, k_key

    def _find_alternative_delivery_slots(
        self,
        target_dt: datetime,
        restaurant: str,
        kot_dt: datetime,
        slot_cap: int,
        count: int = 4,
    ) -> list[str]:
        alts: list[str] = []
        delta = kot_dt - target_dt
        for step in range(1, 9):
            cand_target = target_dt + timedelta(minutes=step * self.slot_minutes)
            cand_kot = cand_target + delta
            d_key, _, _ = self.slot_key(cand_target)
            d_load = len(self._slot_reservations.get(d_key, set()))
            if d_load < slot_cap and self.kitchen_capacity.can_reserve_slot(restaurant, cand_kot):
                alts.append(d_key)
            if len(alts) >= count:
                break
        return alts

    async def release_order(self, order_id: str) -> None:
        async with self._lock:
            d_key = self._order_to_slot.pop(order_id, None)
            if d_key and d_key in self._slot_reservations:
                self._slot_reservations[d_key].discard(order_id)
                if not self._slot_reservations[d_key]:
                    self._slot_reservations.pop(d_key, None)
            self.kitchen_capacity.release_order(order_id)

    def get_available_slots(
        self,
        restaurant: str,
        start_dt: datetime,
        horizon_hours: int = 4,
        estimated_lead_mins: float = 15.0,
    ) -> list[DeliverySlotInfo]:
        slots: list[DeliverySlotInfo] = []
        _, first_start, _ = self.slot_key(start_dt)
        total_slots = max(1, int((horizon_hours * 60) // self.slot_minutes))
        lead_delta = timedelta(minutes=max(0.0, estimated_lead_mins))

        for idx in range(total_slots):
            s_start = first_start + timedelta(minutes=idx * self.slot_minutes)
            s_end = s_start + timedelta(minutes=self.slot_minutes)
            key = s_start.isoformat()
            reserved = len(self._slot_reservations.get(key, set()))
            rem = max(0, self.default_rider_slot_capacity - reserved)

            est_kot = s_start - lead_delta
            k_status = self.kitchen_capacity.get_status(restaurant, est_kot)
            feasible_time = s_end > start_dt
            brk = match_campus_break(s_start, self.break_profiles)

            slots.append(
                DeliverySlotInfo(
                    slot_key=key,
                    slot_start=s_start.isoformat(),
                    slot_end=s_end.isoformat(),
                    max_capacity=self.default_rider_slot_capacity,
                    reserved_count=reserved,
                    remaining_capacity=rem,
                    kitchen_remaining_capacity=k_status.available_slots,
                    available=(feasible_time and rem > 0 and k_status.available_slots > 0),
                    campus_break_tag=brk.break_name if brk else None,
                )
            )
        return slots

    def reset(self) -> None:
        self._slot_reservations.clear()
        self._order_to_slot.clear()
