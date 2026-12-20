import { BackendApiError } from '@/services/api/apiErrors';
import {
  buildConnectedCoupons,
  buildConnectedTrackingSnapshot,
  formatConnectedError,
  mapCartToCustomerCart,
  mapConnectedStateToOrderStatus,
  mapPaymentMethodToBackend,
  mapQuoteToCartBillBreakdown,
  mapReceiptToOrder,
} from '@/services/repositories/connectedOrderAdapter';
import { Receipt } from '@/services/repositories/customerOrders';

describe('connectedOrderAdapter', () => {
  it('maps backend order states accurately', () => {
    expect(mapConnectedStateToOrderStatus('ORDER_PLACED')).toBe('ORDER_PLACED');
    expect(mapConnectedStateToOrderStatus('COOKING')).toBe('PREPARING');
    expect(mapConnectedStateToOrderStatus('IN_TRANSIT')).toBe('OUT_FOR_DELIVERY');
    expect(mapConnectedStateToOrderStatus('DELIVERED')).toBe('DELIVERED');
    expect(mapConnectedStateToOrderStatus('CANCELLED')).toBe('CANCELLED');
  });

  it('maps quote paise to CartBillBreakdown', () => {
    const bill = mapQuoteToCartBillBreakdown({
      restaurant: 'Mehfil Biryani',
      location: 'Boys Hostel Gate 2',
      restaurant_id: 'REST_MEHFIL',
      location_id: 'LOC_HOSTEL_GATE_2',
      pickup: [17.5165, 78.6272],
      drop: [17.523, 78.6338],
      items: [
        {
          menu_item_id: 'ITEM_1',
          quantity: 2,
          name: 'Chicken Dum Biryani',
          unit_paise: 24000,
          amount_paise: 48000,
        },
      ],
      subtotal_paise: 48000,
      discount_paise: 5000,
      tax_paise: 2400,
      delivery_paise: 2500,
      total_paise: 47900,
    });

    expect(bill.itemSubtotalPaise).toBe(48000);
    expect(bill.couponDiscountPaise).toBe(5000);
    expect(bill.illustrativeTaxPaise).toBe(2400);
    expect(bill.deliveryChargePaise).toBe(2500);
    expect(bill.totalPayablePaise).toBe(47900);
    expect(bill.totalPayable).toBe(479);
  });

  it('merges duplicate menu items into a valid customer Cart', () => {
    const baseFood = {
      id: 'ITEM_1',
      restaurantId: 'REST_MEHFIL',
      categoryId: 'biryani',
      name: 'Biryani',
      description: 'Desc',
      foodCategory: 'Biryani',
      cuisine: 'Hyderabadi',
      price: 240,
      dietaryType: 'non_veg' as const,
      isAvailable: true,
      availabilityStatus: 'available' as const,
      imageUrl: '',
      preparationMinutes: 20,
      freshnessProfile: { optimalWindowMinutes: 30, packagingStyle: 'Box' },
      customizationAvailable: false,
      addOnAvailable: false,
      dataSource: 'fictional_demo' as const,
      isDemoData: true as const,
    };

    const cart = mapCartToCustomerCart({
      items: [
        {
          id: 'line-1',
          restaurantId: 'REST_MEHFIL',
          foodItem: baseFood,
          quantity: 1,
          selections: [{ groupId: 'g', groupName: 'Opts', optionIds: ['CUTLERY'], optionNames: ['Cutlery'], adjustmentTotal: 0 }],
          canonicalCustomizationKey: 'CUTLERY',
          baseUnitPrice: 240,
          customizationAdjustment: 0,
          unitPrice: 240,
          lineTotal: 240,
          createdAtIso: '2026-01-01T00:00:00.000Z',
          updatedAtIso: '2026-01-01T00:00:00.000Z',
        },
        {
          id: 'line-2',
          restaurantId: 'REST_MEHFIL',
          foodItem: baseFood,
          quantity: 2,
          selections: [],
          canonicalCustomizationKey: '',
          baseUnitPrice: 240,
          customizationAdjustment: 0,
          unitPrice: 240,
          lineTotal: 480,
          createdAtIso: '2026-01-01T00:00:00.000Z',
          updatedAtIso: '2026-01-01T00:00:00.000Z',
        },
      ],
      restaurantId: 'REST_MEHFIL',
      locationId: 'LOC_HOSTEL_GATE_2',
      deliveryMode: 'campus_pool',
      deliveryTiming: 'IMMEDIATE',
      couponCode: 'STUDENT10',
      deliveryNote: 'Call at gate',
    });

    expect(cart.items).toEqual([
      { menu_item_id: 'ITEM_1', quantity: 3, customization_ids: ['CUTLERY'] },
    ]);
    expect(cart.delivery_mode).toBe('CAMPUS_POOL');
    expect(cart.coupon).toBe('STUDENT10');
  });

  it('maps Receipt to Order and TrackingSnapshot', () => {
    const receipt: Receipt = {
      order_id: 'ORD_abc123',
      state: 'OUT_FOR_DELIVERY',
      live: true,
      created_at: 1735000000,
      eta_mins: 12,
      payment: 'Demo UPI',
      delivery_mode: 'CAMPUS_POOL',
      is_pooled: true,
      restaurant: 'Mehfil Biryani',
      location: 'Boys Hostel Gate 2',
      restaurant_id: 'REST_MEHFIL',
      location_id: 'LOC_HOSTEL_GATE_2',
      pickup: [17.5165, 78.6272],
      drop: [17.523, 78.6338],
      rider: [17.519, 78.63],
      items: [
        {
          menu_item_id: 'ITEM_1',
          quantity: 1,
          name: 'Chicken Dum Biryani',
          unit_paise: 24000,
          amount_paise: 24000,
        },
      ],
      subtotal_paise: 24000,
      discount_paise: 0,
      tax_paise: 1200,
      delivery_paise: 2000,
      total_paise: 27200,
    };

    const order = mapReceiptToOrder(receipt);
    expect(order.id).toBe('ORD_abc123');
    expect(order.status).toBe('OUT_FOR_DELIVERY');
    expect(order.deliveryMode).toBe('CAMPUS_POOL');
    expect(order.bill.totalPayable).toBe(272);

    const snapshot = buildConnectedTrackingSnapshot(receipt, order);
    expect(snapshot.status).toBe('OUT_FOR_DELIVERY');
    expect(snapshot.etaMinutes).toBe(12);
    expect(snapshot.isCompleted).toBe(false);
  });

  it('formats distinct BackendApiError messages cleanly', () => {
    expect(
      formatConnectedError(
        new BackendApiError('UNAUTHORIZED', 'Unauthorized', { statusCode: 401 }),
      ),
    ).toContain('session expired');
    expect(
      formatConnectedError(
        new BackendApiError('TIMEOUT', 'Timeout'),
      ),
    ).toContain('too long');
    expect(mapPaymentMethodToBackend(null)).toBe('Demo UPI');
    expect(
      buildConnectedCoupons({
        slots: [],
        customizations: {},
        coupons: [{ code: 'STUDENT10', minimum_paise: 15000, label: '10% Off' }],
      })[0].code,
    ).toBe('STUDENT10');
  });
});
