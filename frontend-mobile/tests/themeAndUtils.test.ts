import { demoRepository } from '@/services';
import { useCartStore } from '@/stores';
import { colors, spacing, theme } from '@/theme';
import { formatDistanceKm, formatEtaRange, formatINR, getViewportTier, scaleByWidth } from '@/utils';

describe('Design System & Utilities', () => {
  it('exposes centralized brand and status colours', () => {
    expect(colors.brand.primary).toBe('#FC8019');
    expect(colors.status.success).toBe('#1BA672');
    expect(theme.spacing.base).toBe(spacing.base);
  });

  it('classifies Android viewport widths accurately (360dp - 430dp)', () => {
    expect(getViewportTier(360)).toBe('compact');
    expect(getViewportTier(393)).toBe('standard');
    expect(getViewportTier(412)).toBe('large');
    expect(getViewportTier(430)).toBe('extraLarge');
    expect(scaleByWidth(16, 360)).toBeGreaterThan(0);
  });

  it('formats currency, ETA, and distance values', () => {
    expect(formatINR(229)).toBe('₹229');
    expect(formatEtaRange(22, 28)).toBe('22-28 mins');
    expect(formatDistanceKm(1.4)).toBe('1.4 km');
  });

  it('manages Zustand cart state cleanly with demo items', () => {
    const item = demoRepository.getFoodItems()[0];
    const store = useCartStore.getState();
    store.clearCart();
    expect(useCartStore.getState().getTotalItems()).toBe(0);

    store.addItem(item);
    expect(useCartStore.getState().getItemQuantity(item.id)).toBe(1);
    store.incrementItem(item.id);
    expect(useCartStore.getState().getItemQuantity(item.id)).toBe(2);
    expect(useCartStore.getState().getSubtotal()).toBe(item.price * 2);

    store.decrementItem(item.id);
    store.decrementItem(item.id);
    expect(useCartStore.getState().getTotalItems()).toBe(0);
  });
});
