import { z } from 'zod';

export const CoordinateSchema = z.tuple([
  z.number().min(-90).max(90),
  z.number().min(-180).max(180),
]);

export const AlgorithmModeSchema = z.enum(['A_STAR', 'GREEDY_BEST_FIRST']);

export const OrderStateSchema = z.enum([
  'SCHEDULED_HOLD',
  'KOT_FIRED_PREPARING',
  'RIDER_WAITING_AT_RESTAURANT',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
]);

export const RiderStateSchema = z.enum([
  'IDLE',
  'EN_ROUTE_TO_PICKUP',
  'RIDER_WAITING_AT_RESTAURANT',
  'OUT_FOR_DELIVERY',
]);

const IsoDateTimeOffsetSchema = z.iso.datetime({ offset: true });

export const RiderSnapshotSchema = z
  .strictObject({
    rider_id: z.string().min(1),
    lat: z.number().min(-90).max(90),
    lon: z.number().min(-180).max(180),
    bearing: z.number().min(0).lt(360),
    speed_kmh: z.number().min(0),
    state: RiderStateSchema,
    route_version: z.int().min(0),
    route_coords: z.array(CoordinateSchema),
    segment_traffic_multipliers: z.array(z.number().min(1)),
    current_segment_idx: z.int().min(0),
    segment_progress: z.number().min(0).max(1),
    pooled_order_ids: z.array(z.string().min(1)),
    live_eta_mins: z.number().min(0),
    g_cost: z.number().min(0),
    h_cost: z.number().min(0),
  })
  .superRefine((rider, ctx) => {
    if (rider.state === 'IDLE') {
      if (rider.route_coords.length !== 0) {
        ctx.addIssue({
          code: 'custom',
          path: ['route_coords'],
          message: 'IDLE riders must have empty route_coords',
        });
      }
      if (rider.segment_traffic_multipliers.length !== 0) {
        ctx.addIssue({
          code: 'custom',
          path: ['segment_traffic_multipliers'],
          message: 'IDLE riders must have empty segment_traffic_multipliers',
        });
      }
      return;
    }

    if (rider.route_coords.length < 2) {
      ctx.addIssue({
        code: 'custom',
        path: ['route_coords'],
        message: 'Active riders must have at least 2 route_coords',
      });
      return;
    }

    if (rider.segment_traffic_multipliers.length !== rider.route_coords.length - 1) {
      ctx.addIssue({
        code: 'custom',
        path: ['segment_traffic_multipliers'],
        message: 'segment_traffic_multipliers length must equal route_coords.length - 1',
      });
    }

    if (rider.current_segment_idx >= rider.segment_traffic_multipliers.length) {
      ctx.addIssue({
        code: 'custom',
        path: ['current_segment_idx'],
        message: 'current_segment_idx must be less than segment_traffic_multipliers.length',
      });
    }
  });

export const OrderSnapshotSchema = z.strictObject({
  order_id: z.string().min(1),
  rider_id: z.string().nullable(),
  restaurant: z.string().min(1),
  food_item: z.string().min(1),
  location: z.string().min(1),
  restaurant_coords: CoordinateSchema,
  drop_coords: CoordinateSchema,
  state: OrderStateSchema,
  created_at: IsoDateTimeOffsetSchema,
  target_time: IsoDateTimeOffsetSchema.nullable(),
  kot_trigger_time: IsoDateTimeOffsetSchema,
  kot_fired: z.boolean(),
  kpt_remaining_mins: z.number().min(0),
  live_eta_mins: z.number().min(0),
  freshness_limit_mins: z.number().gt(0),
  freshness_remaining_mins: z.number().min(0),
  live_pulse_score: z.number().min(1).max(5).nullable(),
  review_tags: z.array(z.string()),
  is_pooled: z.boolean(),
  cancelled_at: IsoDateTimeOffsetSchema.nullable().optional(),
  cancellation_deadline: IsoDateTimeOffsetSchema.nullable().optional(),
  can_cancel: z.boolean().optional(),
  cancellation_block_reason: z.string().nullable().optional(),
});

export const CancelOrderResponseSchema = z.object({
  success: z.boolean(),
  order_id: z.string().min(1),
  state: OrderStateSchema.optional(),
  schedule_status: z.string().optional(),
  cancelled_at: IsoDateTimeOffsetSchema.nullable().optional(),
  message: z.string().optional(),
});

export const SimulationSnapshotSchema = z.strictObject({
  sim_time: IsoDateTimeOffsetSchema,
  active_algorithm: AlgorithmModeSchema,
  riders: z.array(RiderSnapshotSchema),
  orders: z.array(OrderSnapshotSchema),
});

export const CreateOrderRequestSchema = z
  .strictObject({
    restaurant: z.string().min(1).optional(),
    food_item: z.string().min(1).optional(),
    location: z.string().min(1).optional(),
    restaurant_id: z.string().min(1).optional(),
    menu_item_id: z.string().min(1).optional(),
    location_id: z.string().min(1).optional(),
    target_time: IsoDateTimeOffsetSchema.nullable(),
    restaurant_coords: CoordinateSchema.optional(),
    drop_coords: CoordinateSchema.optional(),
    route_coords: z.array(CoordinateSchema).min(2).optional(),
    kpt_mins: z.number().gt(0).optional(),
    freshness_limit_mins: z.number().gt(0).optional(),
  })
  .superRefine((data, ctx) => {
    if (!data.restaurant && !data.restaurant_id) {
      ctx.addIssue({
        code: 'custom',
        path: ['restaurant'],
        message: 'Either restaurant or restaurant_id is required',
      });
    }
    if (!data.food_item && !data.menu_item_id) {
      ctx.addIssue({
        code: 'custom',
        path: ['food_item'],
        message: 'Either food_item or menu_item_id is required',
      });
    }
    if (!data.location && !data.location_id) {
      ctx.addIssue({
        code: 'custom',
        path: ['location'],
        message: 'Either location or location_id is required',
      });
    }
  });

export const CreateOrderResponseSchema = z.strictObject({
  success: z.boolean(),
  order_id: z.string().min(1),
  state: OrderStateSchema,
});

export const TrafficChaosRequestSchema = z.strictObject({
  rider_id: z.string().min(1),
  route_version: z.int().min(0),
  segment_index: z.int().min(0),
  traffic_multiplier: z.number().min(1),
});

export const KitchenDelayChaosRequestSchema = z.strictObject({
  order_id: z.string().min(1),
  delay_minutes: z.number().gt(0),
});

export const SpawnPoolOrderResponseSchema = z.strictObject({
  success: z.boolean(),
  order_id: z.string().min(1),
  state: OrderStateSchema,
  rider_id: z.string().nullable(),
  is_pooled: z.boolean(),
});

export const ChaosResponseSchema = z.strictObject({
  success: z.boolean(),
  message: z.string(),
});
