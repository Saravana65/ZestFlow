import type { AlgorithmMode } from '../types/simulation';

export function formatAlgorithmLabel(algorithm: AlgorithmMode): string {
  return algorithm === 'A_STAR' ? 'A* Search' : 'Greedy Best-First Search';
}

export function formatSimClock(isoTimestamp: string | undefined): string {
  if (!isoTimestamp) {
    return '--:--:--';
  }
  const timePart = isoTimestamp.split('T')[1];
  if (!timePart) {
    return '--:--:--';
  }
  return timePart.slice(0, 8);
}

export function formatMinutes(value: number): string {
  return `${value.toFixed(1)} min`;
}
