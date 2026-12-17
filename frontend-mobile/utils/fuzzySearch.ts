/**
 * Normalizes user search queries and catalogue text by lowercasing,
 * removing punctuation (preserving ₹ digits and alphanumeric chars), and collapsing whitespace.
 */
export function normalizeSearchText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^\w\s₹]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenizeSearchText(input: string): string[] {
  const normalized = normalizeSearchText(input);
  if (!normalized) return [];
  return normalized.split(' ').filter((t) => t.length > 0);
}

/**
 * Sensible edit-distance threshold based on token length to prevent noisy fuzzy matches.
 */
export function getFuzzyMaxDistance(tokenLength: number): number {
  if (tokenLength <= 3) return 0;
  if (tokenLength <= 5) return 1;
  return 2;
}

/**
 * Bounded Levenshtein distance with early exit when all row values exceed `maxDistance`.
 * Returns `maxDistance + 1` when the strings are farther apart than `maxDistance`.
 */
export function boundedLevenshtein(
  source: string,
  target: string,
  maxDistance: number,
): number {
  if (source === target) return 0;
  const lenA = source.length;
  const lenB = target.length;
  if (Math.abs(lenA - lenB) > maxDistance) {
    return maxDistance + 1;
  }
  if (lenA === 0) return lenB <= maxDistance ? lenB : maxDistance + 1;
  if (lenB === 0) return lenA <= maxDistance ? lenA : maxDistance + 1;

  let prev = new Array<number>(lenB + 1);
  let curr = new Array<number>(lenB + 1);

  for (let j = 0; j <= lenB; j += 1) {
    prev[j] = j;
  }

  for (let i = 1; i <= lenA; i += 1) {
    curr[0] = i;
    let rowMin = curr[0];
    const chA = source.charCodeAt(i - 1);

    for (let j = 1; j <= lenB; j += 1) {
      const cost = chA === target.charCodeAt(j - 1) ? 0 : 1;
      const val = Math.min(
        prev[j] + 1,
        curr[j - 1] + 1,
        prev[j - 1] + cost,
      );
      curr[j] = val;
      if (val < rowMin) rowMin = val;
    }

    if (rowMin > maxDistance) {
      return maxDistance + 1;
    }

    const tmp = prev;
    prev = curr;
    curr = tmp;
  }

  return prev[lenB] <= maxDistance ? prev[lenB] : maxDistance + 1;
}
