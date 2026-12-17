/**
 * Formats an integer or decimal rupee amount for display.
 */
export function formatINR(amount: number): string {
  const rounded = Math.round(amount);
  return `₹${rounded}`;
}

/**
 * Formats an ETA range like "22-28 mins".
 */
export function formatEtaRange(minMinutes: number, maxMinutes: number): string {
  if (minMinutes === maxMinutes) {
    return `${minMinutes} mins`;
  }
  return `${minMinutes}-${maxMinutes} mins`;
}

/**
 * Formats distance in kilometers cleanly.
 */
export function formatDistanceKm(distanceKm: number): string {
  return `${distanceKm.toFixed(1)} km`;
}
