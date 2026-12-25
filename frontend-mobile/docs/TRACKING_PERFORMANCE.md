# Tracking Performance Benchmark (`scripts/benchmarkTracking.ts`)

> **Measurement Scope:** These timings measure Node.js CPU execution for `demoTrackingService.getTrackingSnapshot()` (state reconstruction, route interpolation, dynamic ETA, and heavy-traffic scenario evaluation). They are **not** Android UI rendering FPS measurements.

## Measured Results (100 ticks per workload)

- **1 active order**: `total=6.63ms`, `avgPerTick=0.0663ms`
- **5 active orders**: `total=16.28ms`, `avgPerTick=0.1628ms`
- **10 active orders**: `total=12.56ms`, `avgPerTick=0.1256ms`
- **50 active orders**: `total=38.92ms`, `avgPerTick=0.3892ms`
