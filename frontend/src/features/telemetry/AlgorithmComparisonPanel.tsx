import { GitCompare } from 'lucide-react';

const ALGORITHMS = [
  {
    name: 'A* Search',
    cost: 'f(n) = g(n) + h(n)',
    heuristic: 'Admissible',
    optimality: 'Optimal with admissible h(n)',
    suitability: 'Normal demand (<4 active orders)',
  },
  {
    name: 'Dijkstra',
    cost: 'f(n) = g(n)',
    heuristic: 'None',
    optimality: 'Always optimal (non-negative weights)',
    suitability: 'Baseline shortest-path reference',
  },
  {
    name: 'Greedy Best-First',
    cost: 'f(n) = h(n)',
    heuristic: 'Direct goal',
    optimality: 'Not guaranteed optimal',
    suitability: 'High-demand surge (>=4 active orders)',
  },
] as const;

export function AlgorithmComparisonPanel() {
  return (
    <section
      aria-label="Algorithm Comparison"
      className="rounded-xl border border-neutral-200 bg-white p-4 space-y-3"
    >
      <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
        <div className="flex items-center gap-2">
          <GitCompare className="h-4 w-4 text-[#FC8019]" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-neutral-900">Algorithm Comparison</h2>
        </div>
        <span className="text-[10px] text-neutral-500">Educational reference</span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-[11px]">
          <thead>
            <tr className="border-b border-neutral-200 text-neutral-500">
              <th className="py-1.5 pr-2 font-medium">Algorithm</th>
              <th className="py-1.5 pr-2 font-medium">Cost</th>
              <th className="py-1.5 pr-2 font-medium">Optimality</th>
              <th className="py-1.5 font-medium">Use Case</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100 text-neutral-800">
            {ALGORITHMS.map((algo) => (
              <tr key={algo.name}>
                <td className="py-2 pr-2 font-semibold">{algo.name}</td>
                <td className="py-2 pr-2 font-mono">{algo.cost}</td>
                <td className="py-2 pr-2">{algo.optimality}</td>
                <td className="py-2">{algo.suitability}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="text-[11px] text-neutral-500">
        Live node-expansion benchmarks are not emitted by the backend WebSocket stream.
      </p>
    </section>
  );
}
