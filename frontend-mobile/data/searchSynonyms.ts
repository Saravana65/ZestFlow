/**
 * Carefully scoped food synonyms and Romanized regional spelling variants.
 * Distinct dishes are never conflated across different preparations.
 */
export const FOOD_SYNONYM_GROUPS: readonly (readonly string[])[] = [
  ['biryani', 'biriyani', 'briyani', 'birani'],
  ['dosa', 'dosai'],
  ['curd', 'dahi', 'raita'],
  ['tea', 'chai', 'kulhad'],
  ['paneer', 'cottage cheese'],
  ['roti', 'chapati', 'flatbread', 'naan'],
  ['ice cream', 'icecream', 'gelato'],
  ['veg', 'vegetarian'],
  ['non veg', 'nonveg', 'non vegetarian'],
  ['momo', 'momos', 'dumpling', 'dumplings', 'mommos'],
  ['shawarma', 'shwarma'],
  ['burger', 'burgar', 'burgr'],
  ['pizza', 'piza'],
  ['coffee', 'cappuccino', 'espresso'],
  ['noodles', 'hakka'],
];

const synonymLookup = new Map<string, string[]>();
for (const group of FOOD_SYNONYM_GROUPS) {
  const unique = Array.from(new Set(group));
  for (const term of unique) {
    synonymLookup.set(term, unique.filter((t) => t !== term));
  }
}

export function getSynonymsForTerm(term: string): string[] {
  return synonymLookup.get(term.toLowerCase()) ?? [];
}

/**
 * Curated demonstration trending searches backed by the local catalogue.
 */
export interface TrendingSearchEntry {
  id: string;
  label: string;
  query: string;
  tag: string;
}

export const DEMO_TRENDING_SEARCHES: TrendingSearchEntry[] = [
  { id: 'trend-biryani', label: 'Chicken Biryani', query: 'Chicken Biryani', tag: 'POPULAR' },
  { id: 'trend-dosa', label: 'Masala Dosa', query: 'Masala Dosa', tag: 'BREAKFAST' },
  { id: 'trend-pizza', label: 'Pizza', query: 'Pizza', tag: 'TRENDING' },
  { id: 'trend-burgers', label: 'Burgers', query: 'Burger', tag: 'POPULAR' },
  { id: 'trend-under99', label: 'Meals under ₹99', query: 'Meals under ₹99', tag: 'STUDENT' },
  { id: 'trend-shawarma', label: 'Shawarma', query: 'Shawarma', tag: 'LATE NIGHT' },
  { id: 'trend-momos', label: 'Momos', query: 'Momos', tag: 'SNACKS' },
  { id: 'trend-icecream', label: 'Ice Cream', query: 'Ice Cream', tag: 'DESSERT' },
  { id: 'trend-veg', label: 'Pure Veg Meals', query: 'Veg Thali', tag: 'PURE VEG' },
  { id: 'trend-lunch', label: 'Student Lunch Combos', query: 'Combo', tag: 'COMBO' },
];
