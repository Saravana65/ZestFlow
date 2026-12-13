export type EducationalAlgo = 'A_STAR' | 'DIJKSTRA' | 'GREEDY_BEST_FIRST';

export interface DemoNode {
  id: string;
  label: string;
  x: number;
  y: number;
  h: number;
}

export interface DemoEdge {
  from: string;
  to: string;
  weight: number;
}

export interface FrontierEntry {
  node: string;
  g: number;
  h: number;
  f: number;
  path: string[];
}

export interface EducationalStep {
  stepIndex: number;
  currentNode: string | null;
  frontier: FrontierEntry[];
  visited: string[];
  candidatePath: string[];
  finalPath: string[] | null;
  gCost: number;
  hCost: number;
  fCost: number;
  done: boolean;
}

export const DEMO_NODES: readonly DemoNode[] = [
  { id: 'S', label: 'S (Start)', x: 32, y: 72, h: 5 },
  { id: 'A', label: 'A', x: 112, y: 34, h: 4 },
  { id: 'B', label: 'B', x: 112, y: 112, h: 1 },
  { id: 'C', label: 'C', x: 192, y: 24, h: 3 },
  { id: 'D', label: 'D', x: 248, y: 66, h: 1 },
  { id: 'G', label: 'G (Goal)', x: 304, y: 112, h: 0 },
];

export const DEMO_EDGES: readonly DemoEdge[] = [
  { from: 'S', to: 'A', weight: 2 },
  { from: 'S', to: 'B', weight: 5 },
  { from: 'A', to: 'C', weight: 2 },
  { from: 'A', to: 'D', weight: 4 },
  { from: 'B', to: 'G', weight: 8 },
  { from: 'C', to: 'D', weight: 1 },
  { from: 'D', to: 'G', weight: 2 },
];

function heuristicFor(nodeId: string): number {
  return DEMO_NODES.find((n) => n.id === nodeId)?.h ?? 0;
}

function evalPriority(algo: EducationalAlgo, g: number, h: number): number {
  if (algo === 'DIJKSTRA') return g;
  if (algo === 'GREEDY_BEST_FIRST') return h;
  return g + h;
}

export function buildEducationalTrace(algo: EducationalAlgo): EducationalStep[] {
  const steps: EducationalStep[] = [];
  const startH = heuristicFor('S');
  let frontier: FrontierEntry[] = [
    {
      node: 'S',
      g: 0,
      h: startH,
      f: evalPriority(algo, 0, startH),
      path: ['S'],
    },
  ];
  const visited: string[] = [];
  const bestG = new Map<string, number>([['S', 0]]);

  steps.push({
    stepIndex: 0,
    currentNode: null,
    frontier: [...frontier],
    visited: [],
    candidatePath: ['S'],
    finalPath: null,
    gCost: 0,
    hCost: startH,
    fCost: evalPriority(algo, 0, startH),
    done: false,
  });

  let idx = 1;
  while (frontier.length > 0 && idx < 30) {
    frontier.sort((a, b) => a.f - b.f || a.g - b.g || a.node.localeCompare(b.node));
    const current = frontier.shift();
    if (!current) break;

    if (visited.includes(current.node)) {
      continue;
    }
    visited.push(current.node);

    if (current.node === 'G') {
      steps.push({
        stepIndex: idx,
        currentNode: current.node,
        frontier: [...frontier],
        visited: [...visited],
        candidatePath: current.path,
        finalPath: current.path,
        gCost: current.g,
        hCost: current.h,
        fCost: current.f,
        done: true,
      });
      break;
    }

    const outgoing = DEMO_EDGES.filter((e) => e.from === current.node);
    for (const edge of outgoing) {
      if (visited.includes(edge.to)) continue;
      const nextG = current.g + edge.weight;
      const prevBest = bestG.get(edge.to);
      if (prevBest !== undefined && nextG >= prevBest) continue;
      bestG.set(edge.to, nextG);
      const nextH = heuristicFor(edge.to);
      frontier = [
        ...frontier.filter((f) => f.node !== edge.to),
        {
          node: edge.to,
          g: nextG,
          h: nextH,
          f: evalPriority(algo, nextG, nextH),
          path: [...current.path, edge.to],
        },
      ];
    }

    frontier.sort((a, b) => a.f - b.f || a.g - b.g || a.node.localeCompare(b.node));

    steps.push({
      stepIndex: idx,
      currentNode: current.node,
      frontier: [...frontier],
      visited: [...visited],
      candidatePath: current.path,
      finalPath: null,
      gCost: current.g,
      hCost: current.h,
      fCost: current.f,
      done: false,
    });
    idx += 1;
  }

  return steps;
}
