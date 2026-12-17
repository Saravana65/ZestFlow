import { RankedDishMatch, RankedRestaurantMatch } from '@/models';

import { IndexedDishDoc, IndexedRestaurantDoc } from './searchIndex';

export const RANKING_WEIGHTS = {
  exactName: 100,
  prefixName: 75,
  multiWordFullMatch: 55,
  partialName: 40,
  cuisineOrCategory: 28,
  synonymMatch: 22,
  descriptionOrMenu: 14,
  fuzzyMatch: 10,
  availableBonus: 6,
  selectedZoneBonus: 5,
  bestsellerBonus: 4,
  favoriteBonus: 4,
  ratingMultiplier: 1.5,
} as const;

export interface RankingContext {
  normalizedQuery: string;
  queryTokens: string[];
  synonymTokens: string[];
  fuzzyTokens: string[];
  favoriteIds?: Set<string>;
  preferredZoneId?: string;
}

export function scoreRestaurantDoc(
  doc: IndexedRestaurantDoc,
  ctx: RankingContext,
): RankedRestaurantMatch | null {
  const { normalizedQuery, queryTokens, synonymTokens, fuzzyTokens, favoriteIds, preferredZoneId } = ctx;
  let score = 0;
  const matchedTerms = new Set<string>();

  if (doc.normalizedName === normalizedQuery) {
    score += RANKING_WEIGHTS.exactName;
    matchedTerms.add(normalizedQuery);
  } else if (doc.normalizedName.startsWith(normalizedQuery)) {
    score += RANKING_WEIGHTS.prefixName;
    matchedTerms.add(normalizedQuery);
  } else if (doc.normalizedName.includes(normalizedQuery)) {
    score += RANKING_WEIGHTS.partialName;
    matchedTerms.add(normalizedQuery);
  }

  let matchedQueryTokens = 0;
  for (const qt of queryTokens) {
    let tokenMatched = false;
    if (doc.nameTokens.some((nt) => nt === qt || nt.startsWith(qt))) {
      score += RANKING_WEIGHTS.partialName * 0.6;
      tokenMatched = true;
    } else if (
      doc.cuisineTokens.some((ct) => ct.includes(qt)) ||
      doc.categoryTokens.some((cat) => cat.includes(qt)) ||
      doc.localityTokens.some((lt) => lt.includes(qt))
    ) {
      score += RANKING_WEIGHTS.cuisineOrCategory;
      tokenMatched = true;
    } else if (
      doc.menuTokens.some((mt) => mt.includes(qt)) ||
      doc.descTokens.some((dt) => dt.includes(qt))
    ) {
      score += RANKING_WEIGHTS.descriptionOrMenu;
      tokenMatched = true;
    }

    if (tokenMatched) {
      matchedQueryTokens += 1;
      matchedTerms.add(qt);
    }
  }

  if (queryTokens.length > 1 && matchedQueryTokens === queryTokens.length) {
    score += RANKING_WEIGHTS.multiWordFullMatch;
  }

  for (const st of synonymTokens) {
    if (doc.allTokens.has(st)) {
      score += RANKING_WEIGHTS.synonymMatch;
      matchedTerms.add(st);
    }
  }

  if (score === 0) {
    for (const ft of fuzzyTokens) {
      if (doc.allTokens.has(ft)) {
        score += RANKING_WEIGHTS.fuzzyMatch;
        matchedTerms.add(ft);
      }
    }
  }

  if (score === 0) return null;

  const r = doc.restaurant;
  if (r.isAvailable !== false) score += RANKING_WEIGHTS.availableBonus;
  if (preferredZoneId && r.deliveryZoneId === preferredZoneId) {
    score += RANKING_WEIGHTS.selectedZoneBonus;
  }
  if (favoriteIds?.has(r.id)) score += RANKING_WEIGHTS.favoriteBonus;
  score += r.rating * RANKING_WEIGHTS.ratingMultiplier;

  return {
    restaurant: r,
    score: Number(score.toFixed(3)),
    matchedTerms: Array.from(matchedTerms),
    matchingDishesPreview: [],
  };
}

export function scoreDishDoc(
  doc: IndexedDishDoc,
  ctx: RankingContext,
): RankedDishMatch | null {
  const { normalizedQuery, queryTokens, synonymTokens, fuzzyTokens, favoriteIds, preferredZoneId } = ctx;
  let score = 0;
  const matchedTerms = new Set<string>();

  if (doc.normalizedName === normalizedQuery) {
    score += RANKING_WEIGHTS.exactName;
    matchedTerms.add(normalizedQuery);
  } else if (doc.normalizedName.startsWith(normalizedQuery)) {
    score += RANKING_WEIGHTS.prefixName;
    matchedTerms.add(normalizedQuery);
  } else if (doc.normalizedName.includes(normalizedQuery)) {
    score += RANKING_WEIGHTS.partialName;
    matchedTerms.add(normalizedQuery);
  }

  let matchedQueryTokens = 0;
  for (const qt of queryTokens) {
    let tokenMatched = false;
    if (doc.nameTokens.some((nt) => nt === qt || nt.startsWith(qt))) {
      score += RANKING_WEIGHTS.partialName * 0.6;
      tokenMatched = true;
    } else if (
      doc.cuisineTokens.some((ct) => ct.includes(qt)) ||
      doc.categoryTokens.some((cat) => cat.includes(qt)) ||
      doc.restaurantNameTokens.some((rt) => rt.includes(qt))
    ) {
      score += RANKING_WEIGHTS.cuisineOrCategory;
      tokenMatched = true;
    } else if (doc.descTokens.some((dt) => dt.includes(qt))) {
      score += RANKING_WEIGHTS.descriptionOrMenu;
      tokenMatched = true;
    }

    if (tokenMatched) {
      matchedQueryTokens += 1;
      matchedTerms.add(qt);
    }
  }

  if (queryTokens.length > 1 && matchedQueryTokens === queryTokens.length) {
    score += RANKING_WEIGHTS.multiWordFullMatch;
  }

  for (const st of synonymTokens) {
    if (doc.allTokens.has(st)) {
      score += RANKING_WEIGHTS.synonymMatch;
      matchedTerms.add(st);
    }
  }

  if (score === 0) {
    for (const ft of fuzzyTokens) {
      if (doc.allTokens.has(ft)) {
        score += RANKING_WEIGHTS.fuzzyMatch;
        matchedTerms.add(ft);
      }
    }
  }

  if (score === 0) return null;

  const item = doc.item;
  if (item.isAvailable) score += RANKING_WEIGHTS.availableBonus;
  if (item.isBestseller) score += RANKING_WEIGHTS.bestsellerBonus;
  if (doc.restaurant && preferredZoneId && doc.restaurant.deliveryZoneId === preferredZoneId) {
    score += RANKING_WEIGHTS.selectedZoneBonus;
  }
  if (doc.restaurant && favoriteIds?.has(doc.restaurant.id)) {
    score += RANKING_WEIGHTS.favoriteBonus;
  }
  score += (item.rating ?? 4.0) * RANKING_WEIGHTS.ratingMultiplier;

  return {
    item,
    restaurant: doc.restaurant,
    score: Number(score.toFixed(3)),
    matchedTerms: Array.from(matchedTerms),
  };
}
