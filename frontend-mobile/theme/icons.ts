/**
 * Standardized iconography tokens for ZestFlow-Mobile.
 * Primary family: Ionicons (consistent 1.5–2px stroke weight, rounded caps).
 * Pairs active/inactive icon names for Cross-Fade Icons in Phase 15B.
 */
export const iconFamily = 'Ionicons' as const;

export const iconSizes = {
  xs: 12,
  sm: 16,
  md: 20,
  lg: 24,
  xl: 28,
  xxl: 36,
} as const;

export const iconPairings = {
  homeTab: { active: 'home', inactive: 'home-outline' },
  foodTab: { active: 'restaurant', inactive: 'restaurant-outline' },
  ordersTab: { active: 'receipt', inactive: 'receipt-outline' },
  profileTab: { active: 'person', inactive: 'person-outline' },
  favourite: { active: 'heart', inactive: 'heart-outline' },
  location: { active: 'location', inactive: 'location-outline' },
  filter: { active: 'options', inactive: 'options-outline' },
  notifications: { active: 'notifications', inactive: 'notifications-outline' },
} as const;
