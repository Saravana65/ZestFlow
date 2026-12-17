import {
  pulseLabel,
  trackingActive,
  coordinates,
} from "@/services/connectedStatus";
const pulse = {
  restaurant_id: "r",
  contains_demo_data: false,
  eligible_count: 4,
  confidence: "HIGH",
  live_pulse_score: 4.25,
};
it("displays the returned pulse without computing a score locally", () =>
  expect(pulseLabel(pulse, "r")).toBe("4.3 / 5 · 4 eligible reviews"));
it("distinguishes insufficient data from zero stars", () =>
  expect(
    pulseLabel({ ...pulse, confidence: "INSUFFICIENT_DATA" }, "r"),
  ).toMatch(/Not enough/));
it.each([
  { contains_demo_data: true },
  { restaurant_id: "other" },
  { live_pulse_score: 6 },
  { eligible_count: -1 },
])("rejects incorrect pulse %j", (v) =>
  expect(() => pulseLabel({ ...pulse, ...v }, "r")).toThrow(),
);
it.each(["CANCELLED", "DELIVERED"])("stops tracking %s", (state) =>
  expect(trackingActive({ live: true, state })).toBe(false),
);
it("only polls live orders", () => {
  expect(trackingActive({ live: false, state: "OUT_FOR_DELIVERY" })).toBe(
    false,
  );
  expect(trackingActive({ live: true, state: "OUT_FOR_DELIVERY" })).toBe(true);
});
it("maps Keesara coordinates in latitude/longitude order", () =>
  expect(
    coordinates({ pickup: [17.519, 78.63], drop: [17.523, 78.6338] })?.[1],
  ).toEqual({ latitude: 17.523, longitude: 78.6338 }));
it("never invents a missing stop", () =>
  expect(coordinates({ pickup: [], drop: [17, 78] })).toBeNull());
