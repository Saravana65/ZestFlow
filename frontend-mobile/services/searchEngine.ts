import { getSynonymsForTerm } from '@/data';
import {
  DietaryType,
  ParsedBudgetQuery,
  RankedDishMatch,
  RankedRestaurantMatch,
  SearchSuggestion,
} from '@/models';
import {
  boundedLevenshtein,
  getFuzzyMaxDistance,
  normalizeSearchText,
  tokenizeSearchText,
} from '@/utils';

import { getSearchIndex } from './searchIndex';
import { scoreDishDoc, scoreRestaurantDoc } from './searchRanking';

export interface SearchEngineOptions {
  favoriteIds?: Set<string>;
  preferredZoneId?: string;
}

export interface SearchEngineResult {
  restaurants: RankedRestaurantMatch[];
  dishes: RankedDishMatch[];
  parsedBudget: ParsedBudgetQuery;
  suggestedCorrection: string | null;
}

/**
 * Deterministic student budget query parser.
 * Extracts constraints like "under ₹150", "below 200", "meals under 99", "veg meals under 120".
 */
export function parseStudentBudgetQuery(rawQuery: string): ParsedBudgetQuery {
  const normalized = normalizeSearchText(rawQuery);
  let maxPrice: number | null = null;
  let dietaryHint: DietaryType | null = null;

  const priceMatch = normalized.match(/(?:under|below|less than|within|upto)\s*₹?\s*(\d{2,4})/);
  if (priceMatch) {
    maxPrice = Number(priceMatch[1]);
  }

  let cleaned = normalized
    .replace(/(?:under|below|less than|within|upto)\s*₹?\s*\d{2,4}/g, '')
    .replace(/\bmeals?\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (/\b(veg|vegetarian|pure veg)\b/.test(cleaned)) {
    dietaryHint = 'veg';
    cleaned = cleaned.replace(/\b(pure veg|vegetarian|veg)\b/g, '').trim();
  }

  return {
    rawQuery,
    cleanedQuery: cleaned,
    maxPrice,
    dietaryHint,
    isBudgetQuery: maxPrice !== null,
  };
}

function findFuzzyCorrections(tokens: string[], vocabulary: string[]): {
  fuzzyTokens: string[];
  correctionText: string | null;
} {
  const fuzzyTokens: string[] = [];
  const correctedWords: string[] = [];
  let hadCorrection = false;

  for (const token of tokens) {
    const maxDist = getFuzzyMaxDistance(token.length);
    if (maxDist === 0) {
      correctedWords.push(token);
      continue;
    }

    let bestMatch: string | null = null;
    let bestDist = maxDist + 1;

    for (const candidate of vocabulary) {
      if (Math.abs(candidate.length - token.length) > maxDist) continue;
      if (candidate === token) {
        bestMatch = candidate;
        bestDist = 0;
        break;
      }
      const dist = boundedLevenshtein(token, candidate, maxDist);
      if (dist < bestDist) {
        bestDist = dist;
        bestMatch = candidate;
      }
    }

    if (bestMatch && bestDist > 0 && bestDist <= maxDist) {
      fuzzyTokens.push(bestMatch);
      correctedWords.push(bestMatch);
      hadCorrection = true;
    } else {
      correctedWords.push(token);
    }
  }

  return {
    fuzzyTokens: Array.from(new Set(fuzzyTokens)),
    correctionText: hadCorrection ? correctedWords.join(' ') : null,
  };
}

export function searchCatalogue(
  rawQuery: string,
  options: SearchEngineOptions = {},
): SearchEngineResult {
  const index = getSearchIndex();
  const parsedBudget = parseStudentBudgetQuery(rawQuery);
  const effectiveQuery = parsedBudget.cleanedQuery || (parsedBudget.isBudgetQuery ? '' : normalizeSearchText(rawQuery));

  // Pure budget query like "Meals under ₹99" without specific dish keyword
  if (!effectiveQuery && parsedBudget.isBudgetQuery) {
    const dishes: RankedDishMatch[] = index.dishDocs
      .filter((doc) => {
        if (parsedBudget.maxPrice !== null && doc.item.price > parsedBudget.maxPrice) return false;
        if (parsedBudget.dietaryHint && doc.item.dietaryType !== parsedBudget.dietaryHint) return false;
        return true;
      })
      .map((doc) => ({
        item: doc.item,
        restaurant: doc.restaurant,
        score: (doc.item.isBestseller ? 10 : 0) + (doc.item.rating ?? 4),
        matchedTerms: [`under ₹${parsedBudget.maxPrice}`],
      }))
      .sort((a, b) => b.score - a.score || a.item.price - b.item.price);

    const restIds = new Set(dishes.map((d) => d.item.restaurantId));
    const restaurants: RankedRestaurantMatch[] = index.restaurantDocs
      .filter((doc) => restIds.has(doc.restaurant.id))
      .map((doc) => ({
        restaurant: doc.restaurant,
        score: doc.restaurant.rating * 10,
        matchedTerms: [`under ₹${parsedBudget.maxPrice}`],
        matchingDishesPreview: dishes
          .filter((d) => d.item.restaurantId === doc.restaurant.id)
          .slice(0, 2)
          .map((d) => d.item),
      }))
      .sort((a, b) => b.score - a.score);

    return {
      restaurants,
      dishes,
      parsedBudget,
      suggestedCorrection: null,
    };
  }

  if (!effectiveQuery) {
    return {
      restaurants: [],
      dishes: [],
      parsedBudget,
      suggestedCorrection: null,
    };
  }

  const queryTokens = tokenizeSearchText(effectiveQuery);
  const synonymTokens = Array.from(
    new Set(queryTokens.flatMap((t) => getSynonymsForTerm(t))),
  );

  // First pass: exact, prefix, partial, and synonym matching
  const ctx = {
    normalizedQuery: effectiveQuery,
    queryTokens,
    synonymTokens,
    fuzzyTokens: [] as string[],
    favoriteIds: options.favoriteIds,
    preferredZoneId: options.preferredZoneId,
  };

  let restaurantMatches: RankedRestaurantMatch[] = [];
  for (const doc of index.restaurantDocs) {
    const scored = scoreRestaurantDoc(doc, ctx);
    if (scored) restaurantMatches.push(scored);
  }

  let dishMatches: RankedDishMatch[] = [];
  for (const doc of index.dishDocs) {
    if (parsedBudget.maxPrice !== null && doc.item.price > parsedBudget.maxPrice) continue;
    if (parsedBudget.dietaryHint && doc.item.dietaryType !== parsedBudget.dietaryHint) continue;
    const scored = scoreDishDoc(doc, ctx);
    if (scored) dishMatches.push(scored);
  }

  let suggestedCorrection: string | null = null;

  // Second pass: bounded fuzzy matching only when direct/synonym results are sparse
  if (restaurantMatches.length === 0 && dishMatches.length === 0) {
    const { fuzzyTokens, correctionText } = findFuzzyCorrections(
      queryTokens,
      index.vocabularyTokens,
    );

    if (fuzzyTokens.length > 0) {
      suggestedCorrection = correctionText;
      const fuzzyCtx = { ...ctx, fuzzyTokens };

      for (const doc of index.restaurantDocs) {
        const scored = scoreRestaurantDoc(doc, fuzzyCtx);
        if (scored) restaurantMatches.push(scored);
      }

      for (const doc of index.dishDocs) {
        if (parsedBudget.maxPrice !== null && doc.item.price > parsedBudget.maxPrice) continue;
        if (parsedBudget.dietaryHint && doc.item.dietaryType !== parsedBudget.dietaryHint) continue;
        const scored = scoreDishDoc(doc, fuzzyCtx);
        if (scored) dishMatches.push(scored);
      }
    }
  }

  dishMatches.sort(
    (a, b) => b.score - a.score || a.item.id.localeCompare(b.item.id),
  );

  // Attach up to 2 matching dish previews per restaurant match
  const dishesByRest = new Map<string, RankedDishMatch[]>();
  for (const dm of dishMatches) {
    const arr = dishesByRest.get(dm.item.restaurantId) ?? [];
    if (arr.length < 2) arr.push(dm);
    dishesByRest.set(dm.item.restaurantId, arr);
  }

  restaurantMatches = restaurantMatches
    .map((rm) => ({
      ...rm,
      matchingDishesPreview: (dishesByRest.get(rm.restaurant.id) ?? []).map((d) => d.item),
    }))
    .sort((a, b) => b.score - a.score || a.restaurant.id.localeCompare(b.restaurant.id));

  return {
    restaurants: restaurantMatches,
    dishes: dishMatches,
    parsedBudget,
    suggestedCorrection,
  };
}

export function getAutocompleteSuggestions(
  rawQuery: string,
  limit = 8,
): SearchSuggestion[] {
  const normalized = normalizeSearchText(rawQuery);
  if (!normalized) return [];

  const index = getSearchIndex();
  const prefixMatches: SearchSuggestion[] = [];
  const partialMatches: SearchSuggestion[] = [];

  for (const sug of index.suggestionPool) {
    const textNorm = normalizeSearchText(sug.text);
    if (textNorm === normalized || textNorm.startsWith(normalized)) {
      prefixMatches.push(sug);
    } else if (textNorm.includes(normalized)) {
      partialMatches.push(sug);
    }
    if (prefixMatches.length >= limit) break;
  }

  return [...prefixMatches, ...partialMatches].slice(0, limit);
}
