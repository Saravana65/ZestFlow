export interface ReviewTagDefinition {
  id: string;
  label: string;
  polarity: 'positive' | 'negative';
  applicableTo: ('RESTAURANT' | 'FOOD_ITEM')[];
}

export const POSITIVE_REVIEW_TAGS: ReviewTagDefinition[] = [
  {
    id: 'great_taste',
    label: 'Great taste',
    polarity: 'positive',
    applicableTo: ['RESTAURANT', 'FOOD_ITEM'],
  },
  {
    id: 'fresh_food',
    label: 'Fresh food',
    polarity: 'positive',
    applicableTo: ['RESTAURANT', 'FOOD_ITEM'],
  },
  {
    id: 'good_packaging',
    label: 'Good packaging',
    polarity: 'positive',
    applicableTo: ['RESTAURANT', 'FOOD_ITEM'],
  },
  {
    id: 'generous_portion',
    label: 'Generous portion',
    polarity: 'positive',
    applicableTo: ['RESTAURANT', 'FOOD_ITEM'],
  },
  {
    id: 'value_for_money',
    label: 'Value for money',
    polarity: 'positive',
    applicableTo: ['RESTAURANT', 'FOOD_ITEM'],
  },
  {
    id: 'prepared_on_time',
    label: 'Prepared on time',
    polarity: 'positive',
    applicableTo: ['RESTAURANT'],
  },
  {
    id: 'order_accurate',
    label: 'Order accurate',
    polarity: 'positive',
    applicableTo: ['RESTAURANT'],
  },
];

export const NEGATIVE_REVIEW_TAGS: ReviewTagDefinition[] = [
  {
    id: 'food_arrived_cold',
    label: 'Food arrived cold',
    polarity: 'negative',
    applicableTo: ['RESTAURANT', 'FOOD_ITEM'],
  },
  {
    id: 'poor_packaging',
    label: 'Poor packaging',
    polarity: 'negative',
    applicableTo: ['RESTAURANT', 'FOOD_ITEM'],
  },
  {
    id: 'small_portion',
    label: 'Small portion',
    polarity: 'negative',
    applicableTo: ['RESTAURANT', 'FOOD_ITEM'],
  },
  {
    id: 'preparation_delay',
    label: 'Preparation delay',
    polarity: 'negative',
    applicableTo: ['RESTAURANT'],
  },
  {
    id: 'taste_could_improve',
    label: 'Taste could improve',
    polarity: 'negative',
    applicableTo: ['RESTAURANT', 'FOOD_ITEM'],
  },
  {
    id: 'missing_item',
    label: 'Missing item',
    polarity: 'negative',
    applicableTo: ['RESTAURANT'],
  },
  {
    id: 'incorrect_customization',
    label: 'Incorrect customization',
    polarity: 'negative',
    applicableTo: ['RESTAURANT', 'FOOD_ITEM'],
  },
];

export const ALL_REVIEW_TAGS: ReviewTagDefinition[] = [
  ...POSITIVE_REVIEW_TAGS,
  ...NEGATIVE_REVIEW_TAGS,
];

export const REVIEW_TAG_BY_ID: Record<string, ReviewTagDefinition> =
  Object.fromEntries(ALL_REVIEW_TAGS.map((tag) => [tag.id, tag]));
