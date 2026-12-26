import { AlertTriangle } from 'lucide-react';
import { useCartStore } from '../../store/cartStore';

export function CartReplaceModal() {
  const pending = useCartStore((s) => s.pendingConflict);
  const confirmReplaceCart = useCartStore((s) => s.confirmReplaceCart);
  const cancelReplaceCart = useCartStore((s) => s.cancelReplaceCart);

  if (!pending) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Replace cart items"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-4">
        <div className="flex items-start gap-3">
          <div className="rounded-full bg-amber-100 p-2 text-amber-600">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">Replace cart item?</h2>
            <p className="mt-1 text-sm text-slate-600">
              Your cart contains items from{' '}
              <span className="font-medium text-slate-900">{pending.existingRestaurantName}</span>.
              Do you want to discard the selection and add dishes from{' '}
              <span className="font-medium text-slate-900">{pending.incomingRestaurantName}</span>?
            </p>
          </div>
        </div>
        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={cancelReplaceCart}
            className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={confirmReplaceCart}
            className="rounded-xl bg-[#FC8019] px-4 py-2 text-sm font-semibold text-white hover:bg-[#e56e0b]"
          >
            Replace Cart
          </button>
        </div>
      </div>
    </div>
  );
}
