import { useEffect } from 'react';

interface CancelOrderDialogProps {
  open: boolean;
  cancelling: boolean;
  onKeep: () => void;
  onConfirm: () => void;
}

export function CancelOrderDialog({ open, cancelling, onKeep, onConfirm }: CancelOrderDialogProps) {
  useEffect(() => {
    if (!open || cancelling) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onKeep();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, cancelling, onKeep]);

  if (!open) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cancel-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#E5E5E5] bg-white p-5 shadow-lg">
        <h2 id="cancel-dialog-title" className="text-base font-bold text-[#171717]">
          Cancel scheduled order?
        </h2>
        <p className="mt-2 text-sm text-neutral-600">
          Your order will not be sent to the restaurant if you cancel before kitchen preparation
          begins. This action cannot be undone.
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            disabled={cancelling}
            onClick={onKeep}
            className="rounded-lg border border-[#E5E5E5] bg-white px-3.5 py-2 text-xs font-semibold text-[#171717] hover:bg-[#F5F5F5] disabled:opacity-50"
          >
            Keep Order
          </button>
          <button
            type="button"
            disabled={cancelling}
            onClick={onConfirm}
            className="rounded-lg bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
          >
            {cancelling ? 'Cancelling…' : 'Confirm Cancellation'}
          </button>
        </div>
      </div>
    </div>
  );
}
