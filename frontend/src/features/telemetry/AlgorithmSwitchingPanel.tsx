import { useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import type { AlgorithmMode, SimulationSnapshot } from '../../types/simulation';
import { formatAlgorithmLabel, formatSimClock } from '../../utils/formatters';

interface AlgorithmSwitchingPanelProps {
  snapshot: SimulationSnapshot | null;
}

const SURGE_ORDER_THRESHOLD = 4;

export function AlgorithmSwitchingPanel({ snapshot }: AlgorithmSwitchingPanelProps) {
  const prefersReduced = useReducedMotion();
  const currentAlgo = snapshot?.active_algorithm;
  const activeOrders = snapshot
    ? snapshot.orders.filter((o) => o.state !== 'DELIVERED' && o.state !== 'CANCELLED').length
    : 0;

  const [history, setHistory] = useState<{
    current: AlgorithmMode | undefined;
    previous: AlgorithmMode | null;
    switchedAt: string | null;
  }>({
    current: currentAlgo,
    previous: null,
    switchedAt: null,
  });

  if (currentAlgo !== history.current) {
    setHistory({
      current: currentAlgo,
      previous: history.current ?? null,
      switchedAt: snapshot?.sim_time ?? null,
    });
  }

  return (
    <section
      aria-label="Algorithm Switching Intelligence"
      className="rounded-xl border border-neutral-200 bg-white p-4 space-y-3"
    >
      <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
        <div className="flex items-center gap-2">
          <ArrowLeftRight className="h-4 w-4 text-[#FC8019]" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-neutral-900">Algorithm Switching</h2>
        </div>
        <span className="font-mono text-[11px] text-neutral-500">
          Threshold: &ge;{String(SURGE_ORDER_THRESHOLD)} orders
        </span>
      </div>

      <motion.div
        key={currentAlgo ?? 'none'}
        initial={prefersReduced ? false : { opacity: 0.7 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.2 }}
        className="grid grid-cols-2 gap-2 text-xs"
      >
        <div className="rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-2">
          <p className="text-[11px] text-neutral-500">Active Algorithm</p>
          <p className="mt-0.5 font-semibold text-[#FC8019]">
            {currentAlgo ? formatAlgorithmLabel(currentAlgo) : '—'}
          </p>
        </div>
        <div className="rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-2">
          <p className="text-[11px] text-neutral-500">Active Orders</p>
          <p className="mt-0.5 font-mono font-semibold text-neutral-900">
            {String(activeOrders)} / {String(SURGE_ORDER_THRESHOLD)}
          </p>
        </div>
      </motion.div>

      {history.previous && history.switchedAt && (
        <p className="rounded-lg border border-orange-200 bg-[#FFF3E8] px-2.5 py-1.5 text-[11px] text-orange-950">
          Switched from {formatAlgorithmLabel(history.previous)} at{' '}
          <span className="font-mono">{formatSimClock(history.switchedAt)}</span>.
        </p>
      )}
    </section>
  );
}
