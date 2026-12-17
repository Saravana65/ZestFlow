# Reverse KOT Timeline Preview

Implemented in `buildPreparationTimeline()` (`services/demoSchedulingService.ts`):

- `Lead Time = max(Kitchen Preparation, Rider Approach) + Transit + Handover + Buffer`
- `KOT Trigger Time = Requested Delivery Time - Lead Time`
- `Food Ready Time = KOT Trigger Time + Kitchen Preparation`
- `Freshness Exposure = Delivery Handover Time - Food Ready Time`

Preparation and rider approach overlap rather than being summed sequentially, and food freshness begins at `Food Ready Time` (excluding cooking duration).
