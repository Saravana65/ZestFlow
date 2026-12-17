# Tracking Architecture

- **Provider Contract (`services/trackingProvider.ts`)**: `TrackingProvider` (`getTrackingSnapshot(order, clock, scenarioOverride?)`).
- **Local Implementation (`services/demoTrackingService.ts`)**: `DemoTrackingProvider` reconstructs order progression, route progress, ETA, freshness exposure, and timeline events deterministically from persisted timestamps + `SchedulingClock`.
- **Developer Demo Screen (`app/showcase/tracking-demo.tsx`)**: Separate internal route for simulation speed (`1×`, `5×`, `10×`, `30×`), pause/resume, clock advance, and scenario switching.
