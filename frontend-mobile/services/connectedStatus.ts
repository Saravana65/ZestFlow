import type { Receipt } from "./repositories/customerOrders";
import type { BackendRestaurantPulseResponse } from "./api/apiTypes";

export function pulseLabel(raw: unknown, id: string) {
  const p = raw as BackendRestaurantPulseResponse;
  if (
    !p ||
    p.restaurant_id !== id ||
    p.contains_demo_data !== false ||
    !Number.isInteger(p.eligible_count) ||
    p.eligible_count < 0 ||
    typeof p.confidence !== "string"
  )
    throw Error("Invalid restaurant pulse");
  if (
    p.confidence === "INSUFFICIENT_DATA" ||
    p.live_pulse_score === null ||
    !p.eligible_count
  )
    return "Not enough verified reviews yet";
  if (
    !Number.isFinite(p.live_pulse_score) ||
    p.live_pulse_score < 1 ||
    p.live_pulse_score > 5
  )
    throw Error("Invalid rating");
  return (
    p.live_pulse_score.toFixed(1) +
    " / 5 · " +
    p.eligible_count +
    " eligible reviews"
  );
}
export function trackingActive(o?: Pick<Receipt, "state" | "live">) {
  return !!o?.live && !["DELIVERED", "CANCELLED"].includes(o.state);
}
export function coordinates(o: Pick<Receipt, "pickup" | "drop">) {
  const stops = [o.pickup, o.drop];
  if (
    !stops.every(
      (v) =>
        Array.isArray(v) &&
        v.length === 2 &&
        v.every(Number.isFinite) &&
        Math.abs(v[0]) <= 90 &&
        Math.abs(v[1]) <= 180,
    )
  )
    return null;
  return stops.map(([latitude, longitude]) => ({ latitude, longitude }));
}
