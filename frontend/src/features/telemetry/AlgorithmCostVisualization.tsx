import type { AlgorithmMode } from '../../types/simulation';

interface AlgorithmCostVisualizationProps {
  algorithm: AlgorithmMode | undefined;
  gCost: number | undefined;
  hCost: number | undefined;
}

export function AlgorithmCostVisualization({
  algorithm,
  gCost,
  hCost,
}: AlgorithmCostVisualizationProps) {
  if (
    !algorithm ||
    gCost === undefined ||
    hCost === undefined ||
    !Number.isFinite(gCost) ||
    !Number.isFinite(hCost) ||
    gCost < 0 ||
    hCost < 0
  ) {
    return (
      <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 text-xs text-neutral-500">
        Algorithm cost telemetry unavailable.
      </div>
    );
  }

  if (algorithm === 'A_STAR') {
    const fCost = gCost + hCost;
    const hasCost = fCost > 0;
    const gPct = hasCost ? Math.round((gCost / fCost) * 100) : 0;
    const hPct = hasCost ? 100 - gPct : 0;

    return (
      <div className="rounded-lg border border-orange-200 bg-[#FFF3E8] p-3 space-y-2.5 text-xs">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-orange-950">A* Cost Function</span>
          <span className="font-mono font-bold text-[#FC8019]">f(n) = g(n) + h(n)</span>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded bg-white px-2 py-1.5 border border-orange-100">
            <p className="text-[10px] text-neutral-500">g(n)</p>
            <p className="font-mono font-semibold text-neutral-900">{gCost.toFixed(2)} min</p>
          </div>
          <div className="rounded bg-white px-2 py-1.5 border border-orange-100">
            <p className="text-[10px] text-neutral-500">h(n)</p>
            <p className="font-mono font-semibold text-neutral-900">{hCost.toFixed(2)} min</p>
          </div>
          <div className="rounded bg-white px-2 py-1.5 border border-orange-200">
            <p className="text-[10px] text-orange-800">f(n)</p>
            <p className="font-mono font-bold text-[#FC8019]">{fCost.toFixed(2)} min</p>
          </div>
        </div>

        <div
          aria-label="A* cost breakdown"
          className="flex h-2 w-full overflow-hidden rounded-full bg-white"
        >
          <div className="bg-neutral-800" style={{ width: `${String(gPct)}%` }} title="g(n)" />
          <div className="bg-[#FC8019]" style={{ width: `${String(hPct)}%` }} title="h(n)" />
        </div>

        <p className="text-[11px] text-neutral-600">
          Balances accumulated path cost g(n) with heuristic remaining estimate h(n).
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 space-y-2 text-xs">
      <div className="flex items-center justify-between">
        <span className="font-semibold text-neutral-900">GBFS Cost Function</span>
        <span className="font-mono font-bold text-[#FC8019]">f(n) = h(n)</span>
      </div>
      <div className="rounded bg-white px-3 py-2 border border-neutral-200 flex items-center justify-between">
        <span className="text-neutral-600">Heuristic Estimate h(n)</span>
        <span className="font-mono font-bold text-[#FC8019]">{hCost.toFixed(2)} min</span>
      </div>
      <p className="text-[11px] text-neutral-600">
        Prioritizes the heuristic estimate h(n) toward the goal during high-demand surges (does not
        guarantee shortest path).
      </p>
    </div>
  );
}
