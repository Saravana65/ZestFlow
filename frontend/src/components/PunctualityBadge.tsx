import { CheckCircle2, Clock } from 'lucide-react';
import type { PunctualityResult } from '../utils/scheduling';

interface PunctualityBadgeProps {
  punctuality: PunctualityResult;
}

const STYLE_MAP: Record<PunctualityResult['status'], string> = {
  pending: 'border-orange-200 bg-[#FFF3E8] text-[#FC8019]',
  on_time: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  early: 'border-sky-200 bg-sky-50 text-sky-800',
  late: 'border-amber-200 bg-amber-50 text-amber-900',
  delivered: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  unavailable: 'border-[#E5E5E5] bg-[#F5F5F5] text-neutral-600',
};

export function PunctualityBadge({ punctuality }: PunctualityBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${STYLE_MAP[punctuality.status]}`}
    >
      {punctuality.status === 'delivered' || punctuality.status === 'on_time' ? (
        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
      ) : (
        <Clock className="h-3 w-3" aria-hidden="true" />
      )}
      <span>{punctuality.label}</span>
    </span>
  );
}
