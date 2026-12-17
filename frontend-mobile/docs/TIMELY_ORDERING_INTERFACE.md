# Timely Ordering Interface

> **Prototype Disclaimer:** Timely Ordering in ZestFlow-Mobile is an unofficial hackathon prototype using local deterministic scenarios. Selected delivery windows do not reserve real restaurant or rider capacity.

## Components (`components/scheduling/`)

- **`DeliveryTimingCard`**: Radio-style selector inside Checkout for `Deliver Now` vs `Schedule for Later`, showing the selected date, time, and estimated arrival window.
- **`ScheduleDeliverySheet`**: `BottomSheet` combining 7-day IST calendar dates, campus break presets, 15-minute interval time slots, arrival window preview, and `Confirm Delivery Time`.
- **`DeliveryDateSelector`**: Calendar-aware 7-day Asia/Kolkata date pills (`Today`, `Tomorrow`, upcoming dates).
- **`DeliveryTimeSlotSelector`**: 15-minute interval grid distinguishing open, selected, and unavailable slots with both labels/icons and colour.
- **`StudentLunchBreakCard`**: Quick campus presets (Morning Break, Lunch Break, Afternoon Break, After Classes, Evening Hostel).
- **`SchedulingEligibilityMessage`**: Customer-friendly eligibility/rejection notices and `Choose Another Time` / `Confirm Updated Window` actions.
- **`TimelyOrderingInfoSheet`**: 5-step student explanation without exposing internal Reverse KOT math.
