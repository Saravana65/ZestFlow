import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { AnimatedAddButton } from '@/components/ordering/AnimatedAddButton';
import { demoRepository } from '@/services/demoRepository';
import { useCartStore } from '@/stores/useCartStore';

describe('Shared menu controls in Connected Mode', () => {
  it('adds and changes quantities through the connected callback, not the local demo cart', async () => {
    const item = demoRepository.getPopularDishes().find(d => d.isAvailable)!;
    const before = useCartStore.getState().items;
    const onChange = jest.fn();
    const view = await render(<AnimatedAddButton item={item} controlled={{quantity: 0, onChange}} />);
    await fireEvent.press(view.getByLabelText(`Add ${item.name} to cart`));
    expect(onChange).toHaveBeenLastCalledWith(1);
    await view.rerender(<AnimatedAddButton item={item} controlled={{quantity: 2, onChange}} />);
    await fireEvent.press(view.getByLabelText(`Increase ${item.name} quantity`));
    expect(onChange).toHaveBeenLastCalledWith(3);
    await fireEvent.press(view.getByLabelText(`Decrease ${item.name} quantity`));
    expect(onChange).toHaveBeenLastCalledWith(1);
    expect(useCartStore.getState().items).toBe(before);
  });
});
