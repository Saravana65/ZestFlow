import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { getCustomizationProfileForFoodItem } from '@/data';
import {
  CartDeliveryDraft,
  CustomizationSelection,
  CustomizedCartItem,
  DemoCoupon,
  FoodItem,
} from '@/models';
import {
  buildCanonicalCustomizationKey,
  buildSelectionsFromMap,
  calculateCustomizationPrice,
  demoRepository,
  getDefaultSelectionsMap,
  validateCouponForCart,
  validateCustomizationSelections,
} from '@/services';

export type AddCartResult =
  | { added: true; lineId: string }
  | {
      added: false;
      reason: 'different_restaurant' | 'unavailable';
      conflictRestaurantId?: string;
    };

function resolveValidSelections(
  foodItem: FoodItem,
  selections: CustomizationSelection[],
): CustomizationSelection[] {
  const profile = getCustomizationProfileForFoodItem(foodItem);
  if (!profile) return selections;

  const selMap: Record<string, string[]> = {};
  for (const s of selections) {
    selMap[s.groupId] = s.optionIds;
  }
  if (validateCustomizationSelections(profile, selMap).valid) {
    return selections;
  }

  const defaultMap = getDefaultSelectionsMap(profile);
  for (const group of profile.groups) {
    if (group.required) {
      const minNeed = Math.max(1, group.minSelections);
      const current = defaultMap[group.id] ?? [];
      if (current.length < minNeed) {
        defaultMap[group.id] = group.options
          .filter((o) => o.isAvailable)
          .slice(0, minNeed)
          .map((o) => o.id);
      }
    }
  }
  return buildSelectionsFromMap(profile, defaultMap);
}

function buildCartLine(
  foodItem: FoodItem,
  selections: CustomizationSelection[],
  quantity: number,
  specialInstructions?: string,
  existingCreatedAt?: string,
): CustomizedCartItem {
  const canonicalKey = buildCanonicalCustomizationKey(selections);
  const pricing = calculateCustomizationPrice(foodItem.price, selections, quantity);
  const now = new Date().toISOString();

  return {
    id: `line-${foodItem.id}::${canonicalKey}`,
    restaurantId: foodItem.restaurantId,
    foodItem,
    quantity: Math.max(1, Math.floor(quantity)),
    selections,
    canonicalCustomizationKey: canonicalKey,
    baseUnitPrice: pricing.baseUnitPrice,
    customizationAdjustment: pricing.customizationAdjustment,
    unitPrice: pricing.unitPrice,
    lineTotal: pricing.lineTotal,
    specialInstructions,
    createdAtIso: existingCreatedAt ?? now,
    updatedAtIso: now,
  };
}

/**
 * Migrates persisted Phase 1-7 cart items into v2 CustomizedCartItem lines,
 * validating against demoRepository and recalculating totals.
 */
export function migratePersistedCartState(persisted: unknown): Partial<CartState> {
  if (!persisted || typeof persisted !== 'object') {
    return {};
  }
  const raw = persisted as Record<string, unknown>;
  const rawItems = Array.isArray(raw.items) ? raw.items : [];

  const migratedItems: CustomizedCartItem[] = [];
  let activeRestId: string | null =
    typeof raw.activeRestaurantId === 'string' ? raw.activeRestaurantId : null;

  for (const entry of rawItems) {
    if (!entry || typeof entry !== 'object') continue;
    const itemRecord = entry as Record<string, unknown>;
    const rawFood = itemRecord.foodItem as FoodItem | undefined;
    if (!rawFood?.id) continue;

    const latestFood = demoRepository.getFoodItemById(rawFood.id) ?? rawFood;
    const qty = typeof itemRecord.quantity === 'number' && itemRecord.quantity > 0
      ? Math.floor(itemRecord.quantity)
      : 1;
    const selections = Array.isArray(itemRecord.selections)
      ? (itemRecord.selections as CustomizationSelection[])
      : [];

    if (!activeRestId) {
      activeRestId = latestFood.restaurantId;
    }
    if (latestFood.restaurantId !== activeRestId) {
      // Enforce single-restaurant constraint during migration
      continue;
    }

    migratedItems.push(
      buildCartLine(
        latestFood,
        selections,
        qty,
        typeof itemRecord.specialInstructions === 'string'
          ? itemRecord.specialInstructions
          : undefined,
        typeof itemRecord.createdAtIso === 'string'
          ? itemRecord.createdAtIso
          : undefined,
      ),
    );
  }

  return {
    items: migratedItems,
    activeRestaurantId: migratedItems.length > 0 ? activeRestId : null,
    cookingInstructions:
      typeof raw.cookingInstructions === 'string' ? raw.cookingInstructions : '',
    appliedCoupon: (raw.appliedCoupon as DemoCoupon | null) ?? null,
    deliveryDraft: (raw.deliveryDraft as CartDeliveryDraft | undefined) ?? {
      mode: 'immediate',
    },
  };
}

interface CartState {
  items: CustomizedCartItem[];
  activeRestaurantId: string | null;
  appliedCoupon: DemoCoupon | null;
  cookingInstructions: string;
  deliveryDraft: CartDeliveryDraft;
  hasHydrated: boolean;
  setHasHydrated: (hydrated: boolean) => void;
  addItem: (foodItem: FoodItem) => void;
  tryAddItem: (
    foodItem: FoodItem,
    selections?: CustomizationSelection[],
    quantity?: number,
    specialInstructions?: string,
  ) => AddCartResult;
  replaceCartWithItem: (
    foodItem: FoodItem,
    selections?: CustomizationSelection[],
    quantity?: number,
    specialInstructions?: string,
  ) => void;
  updateCartLine: (
    lineId: string,
    selections: CustomizationSelection[],
    quantity: number,
    specialInstructions?: string,
  ) => void;
  incrementLine: (lineId: string) => void;
  decrementLine: (lineId: string) => void;
  removeLine: (lineId: string) => void;
  incrementItem: (foodItemId: string) => void;
  decrementItem: (foodItemId: string) => void;
  applyCoupon: (coupon: DemoCoupon) => { valid: boolean; reason?: string };
  removeCoupon: () => void;
  setCookingInstructions: (notes: string) => void;
  updateDeliveryDraft: (patch: Partial<CartDeliveryDraft>) => void;
  clearCart: () => void;
  getLinesForFoodItem: (foodItemId: string) => CustomizedCartItem[];
  getItemQuantity: (foodItemId: string) => number;
  getTotalItems: () => number;
  getSubtotal: () => number;
}

function revalidateAppliedCoupon(
  coupon: DemoCoupon | null,
  items: CustomizedCartItem[],
  restaurantId: string | null,
): DemoCoupon | null {
  if (!coupon || items.length === 0) return null;
  const subtotal = items.reduce((s, i) => s + i.lineTotal, 0);
  const check = validateCouponForCart(coupon, subtotal, restaurantId);
  return check.valid ? coupon : null;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      activeRestaurantId: null,
      appliedCoupon: null,
      cookingInstructions: '',
      deliveryDraft: { mode: 'immediate' },
      hasHydrated: false,

      setHasHydrated: (hydrated) => set({ hasHydrated: hydrated }),

      tryAddItem: (foodItem, selections = [], quantity = 1, specialInstructions) => {
        if (!foodItem.isAvailable) {
          return { added: false, reason: 'unavailable' };
        }
        const state = get();
        if (
          state.items.length > 0 &&
          state.activeRestaurantId &&
          state.activeRestaurantId !== foodItem.restaurantId
        ) {
          return {
            added: false,
            reason: 'different_restaurant',
            conflictRestaurantId: state.activeRestaurantId,
          };
        }

        const validSelections = resolveValidSelections(foodItem, selections);
        const newLine = buildCartLine(
          foodItem,
          validSelections,
          quantity,
          specialInstructions,
        );

        set((prev) => {
          const existing = prev.items.find((entry) => entry.id === newLine.id);
          const nextItems = existing
            ? prev.items.map((entry) =>
                entry.id === newLine.id
                  ? buildCartLine(
                      foodItem,
                      validSelections,
                      entry.quantity + newLine.quantity,
                      specialInstructions ?? entry.specialInstructions,
                      entry.createdAtIso,
                    )
                  : entry,
              )
            : [...prev.items, newLine];

          return {
            activeRestaurantId: foodItem.restaurantId,
            items: nextItems,
            appliedCoupon: revalidateAppliedCoupon(
              prev.appliedCoupon,
              nextItems,
              foodItem.restaurantId,
            ),
          };
        });

        return { added: true, lineId: newLine.id };
      },

      addItem: (foodItem) => {
        get().tryAddItem(foodItem);
      },

      replaceCartWithItem: (
        foodItem,
        selections = [],
        quantity = 1,
        specialInstructions,
      ) => {
        if (!foodItem.isAvailable) return;
        const line = buildCartLine(
          foodItem,
          selections,
          quantity,
          specialInstructions,
        );
        set({
          activeRestaurantId: foodItem.restaurantId,
          items: [line],
          appliedCoupon: null,
          cookingInstructions: '',
        });
      },

      updateCartLine: (lineId, selections, quantity, specialInstructions) =>
        set((state) => {
          const target = state.items.find((i) => i.id === lineId);
          if (!target) return state;

          const updatedLine = buildCartLine(
            target.foodItem,
            selections,
            quantity,
            specialInstructions ?? target.specialInstructions,
            target.createdAtIso,
          );

          const withoutTarget = state.items.filter((i) => i.id !== lineId);
          const duplicateIdx = withoutTarget.findIndex(
            (i) => i.id === updatedLine.id,
          );

          let nextItems: CustomizedCartItem[];
          if (duplicateIdx >= 0) {
            const existing = withoutTarget[duplicateIdx];
            const merged = buildCartLine(
              target.foodItem,
              selections,
              existing.quantity + updatedLine.quantity,
              updatedLine.specialInstructions ?? existing.specialInstructions,
              existing.createdAtIso,
            );
            nextItems = withoutTarget.map((item, idx) =>
              idx === duplicateIdx ? merged : item,
            );
          } else {
            nextItems = state.items.map((item) =>
              item.id === lineId ? updatedLine : item,
            );
          }

          return {
            items: nextItems,
            appliedCoupon: revalidateAppliedCoupon(
              state.appliedCoupon,
              nextItems,
              state.activeRestaurantId,
            ),
          };
        }),

      incrementLine: (lineId) =>
        set((state) => {
          const nextItems = state.items.map((entry) =>
            entry.id === lineId
              ? buildCartLine(
                  entry.foodItem,
                  entry.selections,
                  entry.quantity + 1,
                  entry.specialInstructions,
                  entry.createdAtIso,
                )
              : entry,
          );
          return {
            items: nextItems,
            appliedCoupon: revalidateAppliedCoupon(
              state.appliedCoupon,
              nextItems,
              state.activeRestaurantId,
            ),
          };
        }),

      decrementLine: (lineId) =>
        set((state) => {
          const nextItems = state.items
            .map((entry) => {
              if (entry.id !== lineId) return entry;
              if (entry.quantity <= 1) return null;
              return buildCartLine(
                entry.foodItem,
                entry.selections,
                entry.quantity - 1,
                entry.specialInstructions,
                entry.createdAtIso,
              );
            })
            .filter((entry): entry is CustomizedCartItem => entry !== null);

          const nextRestId =
            nextItems.length === 0 ? null : state.activeRestaurantId;

          return {
            items: nextItems,
            activeRestaurantId: nextRestId,
            appliedCoupon: revalidateAppliedCoupon(
              state.appliedCoupon,
              nextItems,
              nextRestId,
            ),
            cookingInstructions:
              nextItems.length === 0 ? '' : state.cookingInstructions,
          };
        }),

      removeLine: (lineId) =>
        set((state) => {
          const nextItems = state.items.filter((entry) => entry.id !== lineId);
          const nextRestId =
            nextItems.length === 0 ? null : state.activeRestaurantId;

          return {
            items: nextItems,
            activeRestaurantId: nextRestId,
            appliedCoupon: revalidateAppliedCoupon(
              state.appliedCoupon,
              nextItems,
              nextRestId,
            ),
            cookingInstructions:
              nextItems.length === 0 ? '' : state.cookingInstructions,
          };
        }),

      incrementItem: (foodItemId) => {
        const match = get().items.find((e) => e.foodItem.id === foodItemId);
        if (match) get().incrementLine(match.id);
      },

      decrementItem: (foodItemId) => {
        const match = get().items.find((e) => e.foodItem.id === foodItemId);
        if (match) get().decrementLine(match.id);
      },

      applyCoupon: (coupon) => {
        const state = get();
        const subtotal = state.getSubtotal();
        const check = validateCouponForCart(
          coupon,
          subtotal,
          state.activeRestaurantId,
        );
        if (check.valid) {
          set({ appliedCoupon: coupon });
        }
        return { valid: check.valid, reason: check.reason };
      },

      removeCoupon: () => set({ appliedCoupon: null }),

      setCookingInstructions: (notes) =>
        set({ cookingInstructions: notes.slice(0, 140) }),

      updateDeliveryDraft: (patch) =>
        set((state) => ({
          deliveryDraft: { ...state.deliveryDraft, ...patch },
        })),

      clearCart: () =>
        set({
          items: [],
          activeRestaurantId: null,
          appliedCoupon: null,
          cookingInstructions: '',
        }),

      getLinesForFoodItem: (foodItemId) =>
        get().items.filter((entry) => entry.foodItem.id === foodItemId),

      getItemQuantity: (foodItemId) =>
        get()
          .items.filter((entry) => entry.foodItem.id === foodItemId)
          .reduce((sum, entry) => sum + entry.quantity, 0),

      getTotalItems: () =>
        get().items.reduce((sum, entry) => sum + entry.quantity, 0),

      getSubtotal: () =>
        get().items.reduce((sum, entry) => sum + entry.lineTotal, 0),
    }),
    {
      name: 'zestflow-cart-store',
      version: 3,
      storage: createJSONStorage(() => AsyncStorage),
      migrate: (persistedState, version) => {
        const migrated = migratePersistedCartState(persistedState);
        if (version === 2 && migrated.items) {
          migrated.items = migrated.items.map((l) =>
            buildCartLine(
              l.foodItem,
              resolveValidSelections(l.foodItem, l.selections),
              l.quantity,
              l.specialInstructions,
              l.createdAtIso,
            ),
          );
        }
        return migrated;
      },
      partialize: (state) => ({
        items: state.items,
        activeRestaurantId: state.activeRestaurantId,
        appliedCoupon: state.appliedCoupon,
        cookingInstructions: state.cookingInstructions,
        deliveryDraft: state.deliveryDraft,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    },
  ),
);
