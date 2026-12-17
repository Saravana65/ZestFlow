export type DietaryPreference = 'all' | 'veg' | 'non_veg' | 'egg';

export type AppearancePreference = 'light' | 'dark' | 'system';

export type ProfileAvatarOption =
  | 'initials'
  | 'avatar_1'
  | 'avatar_2'
  | 'avatar_3'
  | 'avatar_4';

export interface NotificationPreferences {
  orderUpdates: boolean;
  scheduledReminders: boolean;
  campusPoolUpdates: boolean;
  deliveryCompletion: boolean;
  reviewReminders: boolean;
  demoPromotions: boolean;
}

export interface LocalProfile {
  displayName: string;
  nickname?: string;
  avatarId: ProfileAvatarOption;
  preferredCampusName?: string;
  preferredHostelLabel?: string;
  preferredLocationId?: string;
  dietaryPreference: DietaryPreference;
  preferredLunchBreakId?: string;
  preferCampusPool: boolean;
  reducedMotionOverride: boolean;
  appearanceMode?: AppearancePreference;
  notifications: NotificationPreferences;
  updatedAtIso?: string;
  isDemoProfile: true;
}
