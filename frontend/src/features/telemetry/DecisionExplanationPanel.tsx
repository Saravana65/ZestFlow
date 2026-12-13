import { MessageSquareText } from 'lucide-react';
import {
  mergeBoundedEvents,
  useSnapshotEvents,
  type SnapshotEvent,
} from '../../hooks/useSnapshotEvents';
import type { SimulationSnapshot } from '../../types/simulation';
import { formatSimClock } from '../../utils/formatters';

interface DecisionExplanationPanelProps {
  snapshot: SimulationSnapshot | null;
  extraEvents?: SnapshotEvent[];
}

export function DecisionExplanationPanel({
  snapshot,
  extraEvents = [],
}: DecisionExplanationPanelProps) {
  const snapshotEvents = useSnapshotEvents(snapshot);
  const events = mergeBoundedEvents(snapshotEvents, extraEvents);

  return (
    <section
      aria-label="Decision Explanations"
      className="rounded-xl border border-neutral-200 bg-white p-4 space-y-3"
    >
      <div className="flex items-center gap-2 border-b border-neutral-100 pb-3">
        <MessageSquareText className="h-4 w-4 text-[#FC8019]" aria-hidden="true" />
        <h2 className="text-sm font-semibold text-neutral-900">Observed Decisions</h2>
      </div>

      {events.length === 0 ? (
        <p className="text-xs text-neutral-500">
          Waiting for backend state transitions (assignments, pooling, reroutes, KOT triggers).
        </p>
      ) : (
        <ul className="max-h-52 space-y-1.5 overflow-y-auto pr-1 text-xs">
          {events.map((ev) => (
            <li
              key={ev.id}
              className="rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-1.5"
            >
              <span className="font-mono text-[10px] text-neutral-500">
                {formatSimClock(ev.simTime)}
              </span>
              <p className="text-neutral-800">{ev.message}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
