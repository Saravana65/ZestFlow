import { useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import type { AlgorithmMode, SimulationSnapshot } from '../../types/simulation';
import { formatAlgorithmLabel, formatSimClock } from '../../utils/formatters';

interface AlgorithmSwitchingPanelProps {
  snapshot: SimulationSnapshot | null;
}

interface AlgorithmTransition {
  id: string;
  simTime: string;
  from: AlgorithmMode;
  to: AlgorithmMode;
  activeOrders: number;
  activeRiders: number;
}

const SURGE_ORDER_THRESHOLD = 4;
const MAX_TRANSITIONS = 20;

export function AlgorithmSwitchingPanel({ snapshot }: AlgorithmSwitchingPanelProps) {
  const prefersReduced = useReducedMotion();
  const currentAlgo = snapshot?.active_algorithm;
  const activeOrders = snapshot
    ? snapshot.orders.filter((o) => o.state !== 'DELIVERED' && o.state !== 'CANCELLED').length
    : 0;
  const activeRiders = snapshot ? snapshot.riders.filter((r) => r.state !== 'IDLE').length : 0;

  const [state, setState] = useState<{
    prevSnapshot: SimulationSnapshot | null;
    transitions: AlgorithmTransition[];
  }>({
    prevSnapshot: snapshot,
    transitions: [],
  });

  if (snapshot !== state.prevSnapshot) {
    const prev = state.prevSnapshot;
    const isReset =
      !snapshot || (prev !== null && prev.orders.length > 0 && snapshot.orders.length === 0);

    if (isReset) {
      setState({ prevSnapshot: snapshot, transitions: [] });
    } else if (
      prev &&
      prev.sim_time !== snapshot.sim_time &&
      prev.active_algorithm !== snapshot.active_algorithm
    ) {
      const id = `${snapshot.sim_time}-${prev.active_algorithm}-${snapshot.active_algorithm}`;
      const alreadyExists = state.transitions.some((t) => t.id === id);
      const nextTransitions = alreadyExists
        ? state.transitions
        : [
            {
              id,
              simTime: snapshot.sim_time,
              from: prev.active_algorithm,
              to: snapshot.active_algorithm,
              activeOrders,
              activeRiders,
            },
            ...state.transitions,
          ].slice(0, MAX_TRANSITIONS);
      setState({ prevSnapshot: snapshot, transitions: nextTransitions });
    } else {
      setState({ prevSnapshot: snapshot, transitions: state.transitions });
    }
  }

  const latest = state.transitions[0];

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

      {latest && (
        <p className="rounded-lg border border-orange-200 bg-[#FFF3E8] px-2.5 py-1.5 text-[11px] text-orange-950">
          Switched from {formatAlgorithmLabel(latest.from)} to {formatAlgorithmLabel(latest.to)} at{' '}
          <span className="font-mono">{formatSimClock(latest.simTime)}</span> (
          {String(latest.activeOrders)} active orders, {String(latest.activeRiders)} active riders).
        </p>
      )}

      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px] text-neutral-500">
          <span className="font-medium">Observed Transition History</span>
          <span className="font-mono">{String(state.transitions.length)}</span>
        </div>
        {state.transitions.length === 0 ? (
          <p className="text-[11px] text-neutral-500">
            No algorithm transitions observed in this session.
          </p>
        ) : (
          <ul className="max-h-36 space-y-1 overflow-y-auto pr-1 text-[11px]">
            {state.transitions.map((tr) => (
              <li
                key={tr.id}
                className="flex items-center justify-between rounded border border-neutral-200 bg-neutral-50 px-2 py-1"
              >
                <span className="font-medium text-neutral-800">
                  {formatAlgorithmLabel(tr.from)} → {formatAlgorithmLabel(tr.to)}
                </span>
                <span className="font-mono text-[10px] text-neutral-500">
                  {formatSimClock(tr.simTime)} · {String(tr.activeOrders)}o/
                  {String(tr.activeRiders)}r
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
