# Live-Pulse Performance Benchmark (`scripts/benchmarkLivePulse.ts`)

> **Measurement Scope:** Node.js CPU execution for `aggregateEntityReviews()` (48h window filtering, exponential decay weighting, aspect aggregation, and tag aggregation). Not Android UI rendering FPS.

## Measured Results

- **100 reviews**: `elapsed=2.266ms`, `eligible=89`, `score=2.7699`
- **1,000 reviews**: `elapsed=12.290ms`, `eligible=824`, `score=2.7695`
- **5,000 reviews**: `elapsed=56.736ms`, `eligible=4087`, `score=2.7694`
- **10,000 reviews**: `elapsed=103.637ms`, `eligible=8174`, `score=2.7694`
