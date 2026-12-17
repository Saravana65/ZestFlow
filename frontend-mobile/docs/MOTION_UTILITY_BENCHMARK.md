# Motion Utility Benchmark (`ZestFlow-Mobile`)

- **Script**: `scripts/benchmarkMotionUtilities.ts` (executed via `node --experimental-strip-types scripts/benchmarkMotionUtilities.ts`).
- **Scope**: Deterministic JS host-CPU benchmark for `isValidRect`, `lerpRect`, and `elasticResistance`.
- **Measured Output**: `100,000` iterations in **`21.66 ms`** (**`4,618` ops/ms**, checksum `32865000`).
- **Disclosure**: This is a Node.js JavaScript utility benchmark, NOT Android UI-thread frame rate or native Reanimated worklet profiling.
