# Scheduling Clock (`utils/schedulingClock.ts`)

- **`SchedulingClock`**: Shared abstraction supporting `system` (`Date.now()`), `fixed` (`createFixedClock`), and future `simulated` backend time.
- **Asia/Kolkata (`+05:30`)**: All scheduling dates, slots, and ISO 8601 strings use explicit `+05:30` offsets.
- **Calendar Arithmetic**: `getISTCalendarDates()` uses UTC calendar date increments on IST parts (`Date.UTC(year, month - 1, day + offset)`) for exact midnight rollover and month/year boundaries across the 7-day horizon.

## Phase 12 Accelerated Simulation Clock

- `createAcceleratedClock(initialEpochMs, initialSpeed)` supports `1×`, `5×`, `10×`, and `30×` speeds, `pause()`, `resume()`, `advanceByMs()`, and `resetTo()`.
- Ordinary customer screens use `systemSchedulingClock`; accelerated controls are isolated inside `app/showcase/tracking-demo.tsx`.
