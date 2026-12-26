import { beforeEach, describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { CartReplaceModal } from '../src/features/commerce/CartReplaceModal';
import { useCartStore } from '../src/store/cartStore';

describe('Phase 13 Unified Commerce Cart Store & Replace Modal', () => {
  beforeEach(() => {
    localStorage.clear();
    useCartStore.getState().clearCart();
    useCartStore.getState().cancelReplaceCart();
  });

  it('supports adding multiple items, updating quantities, and persisting to localStorage', () => {
    const store = useCartStore.getState();

    const r1 = store.addItem('REST_ZF_01', 'Spice Garden Kitchen', {
      item_id: 'ITEM_01',
      name: 'Hyderabadi Chicken Dum Biryani',
      image_url: '',
      dietary_type: 'NON_VEG',
      base_price_paise: 28000,
      variant_delta_paise: 0,
      addons: [],
      special_instructions: '',
      quantity: 1,
    });
    expect(r1).toBe(true);

    const r2 = useCartStore.getState().addItem('REST_ZF_01', 'Spice Garden Kitchen', {
      item_id: 'ITEM_02',
      name: 'Mirchi Ka Salan',
      image_url: '',
      dietary_type: 'VEG',
      base_price_paise: 9500,
      variant_delta_paise: 0,
      addons: [],
      special_instructions: '',
      quantity: 1,
    });
    expect(r2).toBe(true);

    const firstItem = useCartStore.getState().items[0];
    expect(firstItem).toBeDefined();
    if (firstItem) {
      useCartStore.getState().updateQuantity(firstItem.lineKey, 2);
    }
    expect(useCartStore.getState().items).toHaveLength(2);
    expect(useCartStore.getState().items[0]?.quantity).toBe(3);

    // Verify localStorage persistence
    const raw = localStorage.getItem('zestflow:cart:v1');
    expect(raw).not.toBeNull();
    expect(raw).toContain('Spice Garden Kitchen');
    expect(raw).toContain('Hyderabadi Chicken Dum Biryani');

    // Remove second item
    const secondItem = useCartStore.getState().items[1];
    expect(secondItem).toBeDefined();
    if (secondItem) {
      useCartStore.getState().removeItem(secondItem.lineKey);
    }
    expect(useCartStore.getState().items).toHaveLength(1);
  });

  it('enforces single-restaurant rule with explicit Replace / Cancel modal', () => {
    useCartStore.getState().addItem('REST_ZF_01', 'Spice Garden Kitchen', {
      item_id: 'ITEM_01',
      name: 'Chicken Biryani',
      image_url: '',
      dietary_type: 'NON_VEG',
      base_price_paise: 28000,
      variant_delta_paise: 0,
      addons: [],
      special_instructions: '',
      quantity: 1,
    });

    const conflict = useCartStore.getState().addItem('REST_ZF_02', 'Dosa Plaza Express', {
      item_id: 'ITEM_21',
      name: 'Masala Dosa',
      image_url: '',
      dietary_type: 'VEG',
      base_price_paise: 11000,
      variant_delta_paise: 0,
      addons: [],
      special_instructions: '',
      quantity: 1,
    });

    expect(conflict).toBe(false);
    expect(useCartStore.getState().pendingConflict).not.toBeNull();

    render(<CartReplaceModal />);
    expect(screen.getByText(/Replace cart item\?/i)).toBeInTheDocument();

    // Cancel keeps original restaurant
    fireEvent.click(screen.getByRole('button', { name: /Cancel/i }));
    expect(useCartStore.getState().restaurantId).toBe('REST_ZF_01');
    expect(useCartStore.getState().items).toHaveLength(1);

    // Trigger again and Replace
    act(() => {
      useCartStore.getState().addItem('REST_ZF_02', 'Dosa Plaza Express', {
        item_id: 'ITEM_21',
        name: 'Masala Dosa',
        image_url: '',
        dietary_type: 'VEG',
        base_price_paise: 11000,
        variant_delta_paise: 0,
        addons: [],
        special_instructions: '',
        quantity: 1,
      });
    });
    fireEvent.click(screen.getByRole('button', { name: /Replace Cart/i }));
    expect(useCartStore.getState().restaurantId).toBe('REST_ZF_02');
    expect(useCartStore.getState().items).toHaveLength(1);
    expect(useCartStore.getState().items[0]?.name).toBe('Masala Dosa');
  });
});
