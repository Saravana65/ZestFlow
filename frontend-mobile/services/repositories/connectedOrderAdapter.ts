import {
  CampusLocation,
  CartBillBreakdown,
  CustomizedCartItem,
  DemoCoupon,
  DemoPaymentMethod,
  Order,
  OrderStatus,
  TrackingSnapshot,
} from '@/models';
import { BackendApiError } from '@/services/api/apiErrors';
import { fromPaise } from '@/services';
import { DEMO_PAYMENT_METHODS } from '@/services/demoPaymentService';
import {
  Cart as CustomerCart,
  CheckoutOptions,
  Price,
  Receipt,
  payments as connectedPaymentLabels,
} from './customerOrders';

export function formatConnectedError(error: unknown, fallback = 'Unable to reach the ZestFlow server right now.'): string {
  if (error instanceof BackendApiError) {
    if (error.statusCode === 401) {
      return 'Your customer session expired. Tap Retry to start a fresh session.';
    }
    if (error.statusCode === 403) {
      return 'This action is restricted on the customer server.';
    }
    if (error.statusCode === 502 || error.statusCode === 503 || error.statusCode === 504) {
      return 'The ZestFlow server is waking up or temporarily busy. Please retry in a few seconds.';
    }
    if (error.category === 'TIMEOUT') {
      return 'The server took too long to respond. Your cart is saved — tap Retry.';
    }
    if (error.category === 'OFFLINE') {
      return 'Could not reach the ZestFlow server. Check your connection and tap Retry.';
    }
    return error.message || fallback;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}

export function mapConnectedStateToOrderStatus(state: string): OrderStatus {
  const normalized = (state || '').trim().toUpperCase();
  switch (normalized) {
    case 'SCHEDULED_HOLD':
    case 'SCHEDULED':
      return 'SCHEDULED_HOLD';
    case 'ORDER_PLACED':
    case 'PLACED':
    case 'CREATED':
      return 'ORDER_PLACED';
    case 'ORDER_CONFIRMED':
    case 'CONFIRMED':
    case 'ACCEPTED':
      return 'ORDER_CONFIRMED';
    case 'PREPARING':
    case 'COOKING':
    case 'IN_KITCHEN':
      return 'PREPARING';
    case 'READY_FOR_PICKUP':
    case 'READY':
      return 'READY_FOR_PICKUP';
    case 'OUT_FOR_DELIVERY':
    case 'PICKED_UP':
    case 'IN_TRANSIT':
    case 'DISPATCHED':
      return 'OUT_FOR_DELIVERY';
    case 'DELIVERED':
    case 'COMPLETED':
      return 'DELIVERED';
    case 'CANCELLED':
    case 'CANCELED':
      return 'CANCELLED';
    default:
      return 'ORDER_PLACED';
  }
}

export function mapQuoteToCartBillBreakdown(price: Price): CartBillBreakdown {
  return {
    itemSubtotalPaise: price.subtotal_paise,
    customizationTotalPaise: 0,
    packagingChargePaise: 0,
    deliveryChargePaise: price.delivery_paise,
    platformFeePaise: 0,
    illustrativeTaxPaise: price.tax_paise,
    couponDiscountPaise: price.discount_paise,
    totalPayablePaise: price.total_paise,
    itemSubtotal: fromPaise(price.subtotal_paise),
    customizationTotal: 0,
    packagingCharge: 0,
    deliveryCharge: fromPaise(price.delivery_paise),
    platformFee: 0,
    illustrativeTax: fromPaise(price.tax_paise),
    couponDiscount: fromPaise(price.discount_paise),
    totalPayable: fromPaise(price.total_paise),
  };
}

export function mapPaymentMethodToBackend(method: DemoPaymentMethod | null): string {
  if (!method) return connectedPaymentLabels[0];
  const exact = connectedPaymentLabels.find(
    (label) => label.toLowerCase() === method.title.toLowerCase(),
  );
  if (exact) return exact;
  switch (method.type) {
    case 'demo_upi':
      return 'Demo UPI';
    case 'demo_card':
      return 'Demo Card';
    case 'demo_wallet':
      return 'Demo Wallet';
    case 'demo_cod':
      return 'Demo Cash on Delivery';
    default:
      return connectedPaymentLabels[0];
  }
}

export function mapBackendPaymentToDemoMethod(paymentLabel: string): DemoPaymentMethod {
  const match = DEMO_PAYMENT_METHODS.find(
    (m) => m.title.toLowerCase() === (paymentLabel || '').toLowerCase(),
  );
  if (match) return match;
  return (
    DEMO_PAYMENT_METHODS[0] ?? {
      id: 'demo-upi',
      type: 'demo_upi',
      title: paymentLabel || 'Demo UPI',
      subtitle: 'Connected customer checkout',
      iconName: 'phone-portrait-outline',
      isSimulated: true,
    }
  );
}

export function mapCartToCustomerCart(params: {
  items: CustomizedCartItem[];
  restaurantId: string | null;
  locationId: string | null | undefined;
  deliveryMode: 'standard' | 'campus_pool' | 'scheduled';
  deliveryTiming: 'IMMEDIATE' | 'SCHEDULED';
  requestedDeliveryIso?: string | null;
  couponCode?: string | null;
  deliveryNote?: string;
}): CustomerCart {
  const merged = new Map<
    string,
    { menu_item_id: string; quantity: number; customization_ids?: string[] }
  >();

  for (const line of params.items) {
    const id = line.foodItem.id;
    const rawCustomizations = line.selections
      .flatMap((s) => s.optionIds)
      .filter((cid) => cid === 'CUTLERY' || cid === 'SEPARATE_PACKING');

    const prev = merged.get(id);
    if (prev) {
      prev.quantity = Math.min(10, prev.quantity + line.quantity);
      if (rawCustomizations.length > 0) {
        prev.customization_ids = Array.from(
          new Set([...(prev.customization_ids ?? []), ...rawCustomizations]),
        ).slice(0, 2);
      }
    } else {
      merged.set(id, {
        menu_item_id: id,
        quantity: Math.min(10, Math.max(1, line.quantity)),
        ...(rawCustomizations.length > 0
          ? { customization_ids: Array.from(new Set(rawCustomizations)).slice(0, 2) }
          : {}),
      });
    }
  }

  const validCoupon =
    params.couponCode && (params.couponCode === 'STUDENT10' || params.couponCode === 'CAMPUS50')
      ? params.couponCode
      : null;

  const isScheduled = params.deliveryTiming === 'SCHEDULED' && Boolean(params.requestedDeliveryIso);
  const note = (params.deliveryNote ?? '').trim().slice(0, 140);

  return {
    restaurant_id: params.restaurantId ?? '',
    location_id: params.locationId ?? '',
    delivery_mode: params.deliveryMode === 'campus_pool' ? 'CAMPUS_POOL' : 'STANDARD',
    delivery_timing: isScheduled ? 'SCHEDULED' : 'IMMEDIATE',
    scheduled_at: isScheduled ? params.requestedDeliveryIso ?? null : null,
    coupon: validCoupon,
    ...(note ? { delivery_note: note } : {}),
    items: Array.from(merged.values()).slice(0, 10),
  };
}

export function buildConnectedCoupons(options: CheckoutOptions): DemoCoupon[] {
  return options.coupons.map((c) => {
    const isPercent = c.code === 'STUDENT10';
    return {
      id: `conn-${c.code}`,
      code: c.code,
      title: c.label,
      description: `Minimum order ₹${Math.round(c.minimum_paise / 100)}`,
      discountType: isPercent ? 'percentage' : 'flat',
      discountValue: isPercent ? 10 : 50,
      minOrderAmount: Math.round(c.minimum_paise / 100),
      isAvailable: true,
      isDemoData: true,
    };
  });
}

export function mapReceiptToOrder(r: Receipt): Order {
  const status = mapConnectedStateToOrderStatus(r.state);
  const createdMs = r.created_at > 1e12 ? r.created_at : r.created_at * 1000;
  const placedAtIso = new Date(createdMs).toISOString();
  const bill = mapQuoteToCartBillBreakdown(r);
  const deliveryMode =
    r.is_pooled || r.delivery_mode === 'CAMPUS_POOL' ? 'CAMPUS_POOL' : 'STANDARD';
  const deliveryTiming = r.timing === 'SCHEDULED' ? 'SCHEDULED' : 'IMMEDIATE';

  const deliveryLocation: CampusLocation = {
    id: r.location_id,
    label: r.location,
    category: 'main_gate',
    categoryLabel: 'Campus Drop Point',
    campusId: 'CAMPUS_KEESARA',
    campusName: 'ZestFlow Campus',
    buildingOrGate: r.location,
    landmark: r.location,
    latitude: r.drop?.[0] ?? 17.5205,
    longitude: r.drop?.[1] ?? 78.6312,
    isDemoData: true,
  };

  return {
    id: r.order_id,
    submissionAttemptId: `conn-${r.order_id}`,
    restaurantId: r.restaurant_id,
    restaurantName: r.restaurant,
    items: r.items.map((item, idx) => ({
      lineId: `conn-line-${r.order_id}-${idx}`,
      foodItemId: item.menu_item_id,
      name: item.name,
      dietaryType: 'veg',
      quantity: item.quantity,
      baseUnitPrice: fromPaise(item.unit_paise),
      customizationAdjustment: 0,
      unitPrice: fromPaise(item.unit_paise),
      lineTotal: fromPaise(item.amount_paise),
      selections: [],
    })),
    appliedCoupon: r.coupons?.[0]
      ? {
          id: `conn-${r.coupons[0]}`,
          code: r.coupons[0],
          title: r.coupons[0],
          description: 'Applied on server',
          discountType: r.coupons[0] === 'STUDENT10' ? 'percentage' : 'flat',
          discountValue: r.coupons[0] === 'STUDENT10' ? 10 : 50,
          minOrderAmount: 0,
          isAvailable: true,
          isDemoData: true,
        }
      : null,
    bill,
    deliveryLocation,
    deliveryPreference: {
      mode: deliveryMode === 'CAMPUS_POOL' ? 'campus_pool' : 'standard',
      campusLocationId: r.location_id,
      deliveryInstructions: r.delivery_note,
      leaveAtDoor: false,
      avoidCalling: false,
    },
    deliveryInstructions: r.delivery_note,
    paymentMethod: mapBackendPaymentToDemoMethod(r.payment),
    paymentStatus: status === 'CANCELLED' ? 'FAILED' : 'SUCCESS',
    status,
    deliveryMode,
    deliveryTiming,
    requestedDeliveryIso: r.target_time ?? r.scheduled_at ?? undefined,
    placedAtIso,
    estimatedEtaMinutes: r.eta_mins ?? 25,
    orderSource: 'zestflow_mobile_prototype',
    isDemoData: true,
  };
}

export function buildConnectedTrackingSnapshot(r: Receipt, order: Order): TrackingSnapshot {
  const status = mapConnectedStateToOrderStatus(r.state);
  const stages: OrderStatus[] = [
    'ORDER_PLACED',
    'ORDER_CONFIRMED',
    'PREPARING',
    'READY_FOR_PICKUP',
    'OUT_FOR_DELIVERY',
    'DELIVERED',
  ];
  const activeIdx = Math.max(0, stages.indexOf(status));
  const progressFraction =
    status === 'DELIVERED'
      ? 1
      : status === 'CANCELLED'
        ? 0
        : Math.min(0.95, (activeIdx + 0.5) / (stages.length - 1));

  const totalDistanceMeters = 1800;
  const remainingDistanceMeters = Math.max(
    0,
    Math.round(totalDistanceMeters * (1 - progressFraction)),
  );
  const etaMinutes = status === 'DELIVERED' ? 0 : Math.max(1, Math.round(r.eta_mins ?? 18));

  const labels: Record<OrderStatus, string> = {
    SCHEDULED_HOLD: 'Scheduled for upcoming campus slot',
    ORDER_PLACED: 'Order placed with kitchen',
    ORDER_CONFIRMED: 'Kitchen confirmed your order',
    PREPARING: 'Kitchen is preparing your meal',
    READY_FOR_PICKUP: 'Packed and awaiting campus rider',
    OUT_FOR_DELIVERY: 'Rider is on the way to your gate',
    DELIVERED: 'Delivered to campus drop point',
    CANCELLED: 'Order cancelled',
  };

  const fromPoint = {
    x: r.pickup?.[1] ?? 78.6272,
    y: r.pickup?.[0] ?? 17.5165,
    label: order.restaurantName,
  };
  const toPoint = {
    x: r.drop?.[1] ?? 78.6312,
    y: r.drop?.[0] ?? 17.5205,
    label: order.deliveryLocation.label,
  };
  const riderPoint = r.rider?.length === 2
    ? { x: r.rider[1], y: r.rider[0], label: 'Campus Rider' }
    : {
        x: fromPoint.x + (toPoint.x - fromPoint.x) * progressFraction,
        y: fromPoint.y + (toPoint.y - fromPoint.y) * progressFraction,
        label: 'Campus Rider',
      };

  return {
    orderId: order.id,
    status,
    poolingStatus:
      r.delivery_mode === 'CAMPUS_POOL' || r.is_pooled
        ? status === 'DELIVERED'
          ? 'DELIVERED'
          : 'SHARED_DELIVERY_PLANNED'
        : undefined,
    etaMinutes,
    arrivalWindowLabel: status === 'DELIVERED' ? 'Delivered' : `${etaMinutes} mins`,
    bannerMessage: labels[status],
    freshnessExposureMinutes: 0,
    freshnessLimitMinutes: 35,
    freshnessAtRisk: false,
    route: {
      routeId: `conn-route-${order.id}`,
      restaurantId: order.restaurantId,
      campusLocationId: order.deliveryLocation.id,
      points: [fromPoint, toPoint],
      segments: [
        {
          id: `seg-1-${order.id}`,
          from: fromPoint,
          to: toPoint,
          distanceMeters: totalDistanceMeters,
          baseDurationSeconds: etaMinutes * 60,
          trafficMultiplier: 1,
        },
      ],
      totalDistanceMeters,
      baseTotalDurationSeconds: etaMinutes * 60,
      routeType: 'schematic_campus',
      provenance: 'fictional_schematic_demo',
      isDemoData: true,
    },
    routeProgress: {
      totalDistanceMeters,
      remainingDistanceMeters,
      currentSegmentIndex: 0,
      segmentProgress: progressFraction,
      riderPosition: riderPoint,
      riderHeadingDeg: 90,
      completionRatio: progressFraction,
      isCompleted: status === 'DELIVERED',
    },
    timelineEvents: stages.map((stage, idx) => ({
      id: `evt-${order.id}-${stage}`,
      status: stage,
      title: stage.replace(/_/g, ' '),
      description: labels[stage],
      isCompleted: status === 'DELIVERED' ? true : idx < activeIdx,
      isCurrent: status !== 'DELIVERED' && idx === activeIdx,
    })),
    isCompleted: status === 'DELIVERED',
    deliveredAtIso: status === 'DELIVERED' ? new Date().toISOString() : undefined,
    reviewEligible: status === 'DELIVERED',
    scenarioId: 'normal_immediate',
    simulatedRiderLabel: 'ZestFlow Campus Rider',
    isDemoData: true,
  };
}
