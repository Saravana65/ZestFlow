import { catalogueFoodItems, getCustomizationProfileForFoodItem } from "@/data";
import {
  demoRepository,
  buildSelectionsFromMap,
  getCouponByCode,
  placeSimulatedOrder,
  DEMO_PAYMENT_METHODS,
} from "@/services";
import { useCartStore, useLocationStore, useOrderStore } from "@/stores";

test("a customized portion and CAMPUS50 persist on the same simulated receipt", async () => {
  const dish = catalogueFoodItems.find(
    (i) =>
      i.isAvailable &&
      i.foodCategory === "Biryani" &&
      i.customizationAvailable &&
      demoRepository.getRestaurantById(i.restaurantId)?.branch.isOpen,
  )!;
  const choices = buildSelectionsFromMap(
    getCustomizationProfileForFoodItem(dish)!,
    {
      "grp-biryani-portion": ["opt-bir-dbl"],
      "grp-biryani-spice": ["opt-bir-med"],
    },
  );
  useCartStore.getState().clearCart();
  expect(useCartStore.getState().tryAddItem(dish, choices, 2).added).toBe(true);
  expect(
    useCartStore.getState().applyCoupon(getCouponByCode("CAMPUS50")!).valid,
  ).toBe(true);
  const { items, activeRestaurantId, appliedCoupon } = useCartStore.getState();
  const result = await placeSimulatedOrder({
    submissionAttemptId: "phase18-customized",
    items,
    activeRestaurantId,
    appliedCoupon,
    deliveryLocation: demoRepository.getCampusLocations()[0],
    deliveryPreference: useLocationStore.getState().deliveryPreference,
    paymentMethod: DEMO_PAYMENT_METHODS[0],
    scenario: "success",
    persistOrder: useOrderStore.getState().addOrder,
    clearCartAfterOrder: useCartStore.getState().clearCart,
  });
  expect(result.ok).toBe(true);
  if (result.ok) {
    expect(result.order.items[0].customizationAdjustment).toBe(70);
    expect(result.order.bill.couponDiscount).toBe(50);
    expect(result.order.bill.customizationTotal).toBe(140);
    expect(useCartStore.getState().items).toHaveLength(0);
  }
});
