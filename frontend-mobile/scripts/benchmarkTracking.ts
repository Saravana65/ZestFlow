/**
 * Node.js CPU benchmark for Phase 12 tracking state reconstruction, route interpolation,
 * dynamic ETA calculation, and traffic/kitchen delay scenario evaluation.
 *
 * Note: Measures Node.js CPU execution time only; not Android UI rendering FPS.
 */
// Stub react-native for pure Node.js execution when utils/responsive is pulled in via @/utils
(globalThis as Record<string, unknown>).__DEV__ = false;
const Module = require('module');
const origLoad = Module._load;
Module._load = function (request: string, parent: unknown, isMain: boolean) {
  if (request === 'react-native-reanimated') {
    const fn = () => 0;
    return {
      Easing: { bezier: () => fn, out: () => fn, in: () => fn, inOut: () => fn, linear: fn, quad: fn, cubic: fn },
    };
  }
  if (request === 'react-native') {
    return {
      Dimensions: { get: () => ({ width: 393, height: 851 }) },
      Platform: { OS: 'android', select: (o: Record<string, unknown>) => o.android ?? o.default },
    };
  }
  return origLoad.apply(this, [request, parent, isMain]);
};

import type { Order } from '../models/order';
const { demoTrackingService } = require('../services/demoTrackingService');
const { createFixedClock } = require('../utils/schedulingClock');

function buildBenchmarkOrder(index: number): Order {
  return {
    id: `ZF-BENCH-${index + 1}`,
    submissionAttemptId: `ATT-BENCH-${index + 1}`,
    restaurantId: `rest-${(index % 10) + 1}`,
    restaurantName: 'Benchmark Kitchen',
    items: [],
    appliedCoupon: null,
    bill: {
      itemSubtotalPaise: 24000,
      customizationTotalPaise: 0,
      packagingChargePaise: 1500,
      deliveryChargePaise: 3500,
      platformFeePaise: 500,
      illustrativeTaxPaise: 1200,
      couponDiscountPaise: 0,
      totalPayablePaise: 30700,
      itemSubtotal: 240,
      customizationTotal: 0,
      packagingCharge: 15,
      deliveryCharge: 35,
      platformFee: 5,
      illustrativeTax: 12,
      couponDiscount: 0,
      totalPayable: 307,
    },
    deliveryLocation: {
      id: `loc-${(index % 5) + 1}`,
      label: 'Boys Hostel Gate 2',
      category: 'hostel_gate',
      categoryLabel: 'Hostel Gate',
      campusId: 'campus-demo-1',
      campusName: 'ZestFlow Demo Campus',
      buildingOrGate: 'Gate 2',
      landmark: 'Near Hostel Block',
      isDemoData: true,
    },
    deliveryPreference: {
      mode: 'standard',
      leaveAtDoor: false,
      avoidCalling: false,
    },
    paymentMethod: {
      id: 'demo-upi',
      type: 'demo_upi',
      title: 'Demo UPI (Simulated)',
      subtitle: 'Local simulation',
      iconName: 'phone-portrait-outline',
      isSimulated: true,
    },
    paymentStatus: 'SUCCESS',
    status: 'OUT_FOR_DELIVERY',
    deliveryMode: 'STANDARD',
    deliveryTiming: 'IMMEDIATE',
    placedAtIso: new Date(1_700_000_000_000).toISOString(),
    estimatedEtaMinutes: 25,
    orderSource: 'zestflow_mobile_prototype',
    isDemoData: true,
  };
}

function runWorkload(orderCount: number, iterations = 100) {
  const orders = Array.from({ length: orderCount }, (_, i) =>
    buildBenchmarkOrder(i),
  );
  const clock = createFixedClock(1_700_000_000_000 + 16 * 60 * 1000);

  const start = performance.now();
  for (let iter = 0; iter < iterations; iter += 1) {
    for (const order of orders) {
      demoTrackingService.getTrackingSnapshot(order, clock, 'heavy_traffic');
    }
  }
  const elapsedMs = performance.now() - start;
  const perTickMs = elapsedMs / iterations;
  console.log(
    `Workload ${orderCount} active orders (${iterations} ticks): total=${elapsedMs.toFixed(2)}ms, avgPerTick=${perTickMs.toFixed(4)}ms`,
  );
}

runWorkload(1);
runWorkload(5);
runWorkload(10);
runWorkload(50);
