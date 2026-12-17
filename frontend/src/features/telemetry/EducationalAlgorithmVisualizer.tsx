import { useEffect, useState } from 'react';
import { GraduationCap, Pause, Play, RotateCcw, StepForward } from 'lucide-react';
import {
  buildEducationalTrace,
  DEMO_EDGES,
  DEMO_NODES,
  type EducationalAlgo,
} from '../../utils/educationalSearch';

export function EducationalAlgorithmVisualizer() {
  const [algo, setAlgo] = useState<EducationalAlgo>('A_STAR');
  const [stepIdx, setStepIdx] = useState(0);
  const [running, setRunning] = useState(false);

  const trace = buildEducationalTrace(algo);
  const clampedIdx = Math.min(stepIdx, Math.max(0, trace.length - 1));
  const current = trace[clampedIdx] ?? trace[0];

  useEffect(() => {
    if (!running || !current || current.done) {
      return undefined;
    }
    const timer = window.setInterval(() => {
      setStepIdx((prev) => {
        const next = prev + 1;
        if (next >= trace.length - 1) {
          setRunning(false);
          return trace.length - 1;
        }
        return next;
      });
    }, 800);
    return () => {
      window.clearInterval(timer);
    };
  }, [running, current, trace.length]);

  const handleSelectAlgo = (nextAlgo: EducationalAlgo): void => {
    setRunning(false);
    setAlgo(nextAlgo);
    setStepIdx(0);
  };

  const activePath = current?.finalPath ?? current?.candidatePath ?? [];
  const frontierSet = new Set(current?.frontier.map((f) => f.node) ?? []);
  const visitedSet = new Set(current?.visited ?? []);

  return (
    <section
      aria-label="Educational Algorithm Visualizer"
      className="rounded-xl border border-neutral-200 bg-white p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 pb-2.5">
        <div className="flex items-center gap-2">
          <GraduationCap className="h-4 w-4 text-[#FC8019]" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-neutral-900">Graph Search Sandbox</h2>
        </div>
        <span className="rounded-full border border-orange-200 bg-[#FFF3E8] px-2 py-0.5 text-[10px] font-semibold text-orange-900">
          Isolated Demo
        </span>
      </div>

      <p className="rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-1.5 text-[11px] font-medium text-neutral-700">
        Educational algorithm demonstration — not live delivery routing.
      </p>

      <div className="flex flex-wrap gap-1.5">
        {(
          [
            { id: 'A_STAR', label: 'A* Search' },
            { id: 'DIJKSTRA', label: "Dijkstra's Algorithm" },
            { id: 'GREEDY_BEST_FIRST', label: 'Greedy Best-First' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              handleSelectAlgo(item.id);
            }}
            className={`rounded-md border px-2.5 py-1 text-[11px] font-medium ${
              algo === item.id
                ? 'border-[#FC8019] bg-[#FFF3E8] text-[#FC8019]'
                : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="rounded-lg border border-neutral-200 bg-neutral-50/70 p-2">
        <svg
          viewBox="0 0 336 138"
          className="w-full h-36"
          aria-label="Deterministic educational graph"
        >
          {DEMO_EDGES.map((edge) => {
            const fromNode = DEMO_NODES.find((n) => n.id === edge.from);
            const toNode = DEMO_NODES.find((n) => n.id === edge.to);
            if (!fromNode || !toNode) return null;
            const onPath =
              activePath.includes(edge.from) &&
              activePath.includes(edge.to) &&
              activePath.indexOf(edge.to) === activePath.indexOf(edge.from) + 1;
            const mx = (fromNode.x + toNode.x) / 2;
            const my = (fromNode.y + toNode.y) / 2 - 4;
            return (
              <g key={`${edge.from}-${edge.to}`}>
                <line
                  x1={fromNode.x}
                  y1={fromNode.y}
                  x2={toNode.x}
                  y2={toNode.y}
                  stroke={onPath ? '#FC8019' : '#D4D4D4'}
                  strokeWidth={onPath ? 2.5 : 1.5}
                />
                <text
                  x={mx}
                  y={my}
                  textAnchor="middle"
                  className="fill-neutral-500 text-[9px] font-mono"
                >
                  {String(edge.weight)}
                </text>
              </g>
            );
          })}

          {DEMO_NODES.map((node) => {
            const isCurrent = current?.currentNode === node.id;
            const isVisited = visitedSet.has(node.id);
            const isFrontier = frontierSet.has(node.id);
            const fill = isCurrent
              ? '#FC8019'
              : isVisited
                ? '#171717'
                : isFrontier
                  ? '#FFF3E8'
                  : '#FFFFFF';
            const stroke = isCurrent || isFrontier ? '#FC8019' : '#737373';
            const textFill = isCurrent || isVisited ? '#FFFFFF' : '#171717';
            return (
              <g key={node.id}>
                <circle
                  cx={node.x}
                  cy={node.y}
                  r={12}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={1.8}
                />
                <text
                  x={node.x}
                  y={node.y + 3}
                  textAnchor="middle"
                  fill={textFill}
                  className="text-[10px] font-bold"
                >
                  {node.id}
                </text>
                <text
                  x={node.x}
                  y={node.y + 21}
                  textAnchor="middle"
                  className="fill-neutral-500 text-[8px] font-mono"
                >
                  h={String(node.h)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          disabled={running || Boolean(current?.done)}
          onClick={() => {
            setRunning(true);
          }}
          className="inline-flex items-center gap-1 rounded-md bg-neutral-900 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-neutral-800 disabled:bg-neutral-300"
        >
          <Play className="h-3 w-3" aria-hidden="true" />
          Start
        </button>
        <button
          type="button"
          disabled={!running}
          onClick={() => {
            setRunning(false);
          }}
          className="inline-flex items-center gap-1 rounded-md border border-neutral-200 bg-white px-2.5 py-1 text-[11px] font-medium text-neutral-700 disabled:opacity-50"
        >
          <Pause className="h-3 w-3" aria-hidden="true" />
          Pause
        </button>
        <button
          type="button"
          disabled={running || Boolean(current?.done)}
          onClick={() => {
            setStepIdx((prev) => Math.min(trace.length - 1, prev + 1));
          }}
          className="inline-flex items-center gap-1 rounded-md border border-neutral-200 bg-white px-2.5 py-1 text-[11px] font-medium text-neutral-700 disabled:opacity-50"
        >
          <StepForward className="h-3 w-3" aria-hidden="true" />
          Step
        </button>
        <button
          type="button"
          onClick={() => {
            setRunning(false);
            setStepIdx(0);
          }}
          className="inline-flex items-center gap-1 rounded-md border border-neutral-200 bg-white px-2.5 py-1 text-[11px] font-medium text-neutral-700"
        >
          <RotateCcw className="h-3 w-3" aria-hidden="true" />
          Reset
        </button>
      </div>

      {current && (
        <dl className="grid grid-cols-2 gap-2 text-[11px]">
          <div className="rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-1.5">
            <dt className="text-neutral-500">Current / Visited</dt>
            <dd className="mt-0.5 font-mono font-semibold text-neutral-900">
              {current.currentNode ?? 'Start'} · [{current.visited.join(', ') || 'none'}]
            </dd>
          </div>
          <div className="rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-1.5">
            <dt className="text-neutral-500">Costs (g / h / f)</dt>
            <dd className="mt-0.5 font-mono font-semibold text-[#FC8019]">
              {String(current.gCost)} / {String(current.hCost)} / {String(current.fCost)}
            </dd>
          </div>
          <div className="col-span-2 rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-1.5">
            <dt className="text-neutral-500">Frontier Queue</dt>
            <dd className="mt-0.5 font-mono text-neutral-800">
              {current.frontier.length > 0
                ? current.frontier.map((f) => `${f.node}(f=${String(f.f)})`).join(', ')
                : 'Empty'}
            </dd>
          </div>
          <div className="col-span-2 rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-1.5">
            <dt className="text-neutral-500">
              {current.finalPath ? 'Final Path' : 'Candidate Path'}
            </dt>
            <dd className="mt-0.5 font-mono font-semibold text-neutral-900">
              {(current.finalPath ?? current.candidatePath).join(' → ')}
              {current.finalPath ? ` (total cost = ${String(current.gCost)})` : ''}
            </dd>
          </div>
        </dl>
      )}
    </section>
  );
}
