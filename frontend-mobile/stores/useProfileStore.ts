import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { AppearancePreference, LocalProfile, NotificationPreferences } from '@/models';

const DEFAULT_PROFILE: LocalProfile = {
  displayName: 'Campus Student',
  nickname: '',
  avatarId: 'initials',
  preferredCampusName: 'ZestFlow Demo Campus',
  preferredHostelLabel: '',
  preferredLocationId: undefined,
  dietaryPreference: 'all',
  preferredLunchBreakId: 'lunch_break',
  preferCampusPool: false,
  reducedMotionOverride: false,
  appearanceMode: 'light',
  notifications: {
    orderUpdates: true,
    scheduledReminders: true,
    campusPoolUpdates: true,
    deliveryCompletion: true,
    reviewReminders: true,
    demoPromotions: false,
  },
  isDemoProfile: true,
};

export interface ProfileState {
  profile: LocalProfile;
  updateProfile: (patch: Partial<LocalProfile>) => void;
  updateNotifications: (patch: Partial<NotificationPreferences>) => void;
  setAppearanceMode: (mode: AppearancePreference) => void;
  resetProfile: () => void;
}

export const useProfileStore = create<ProfileState>()(
  persist(
    (set) => ({
      profile: DEFAULT_PROFILE,

      updateProfile: (patch) =>
        set((state) => ({
          profile: {
            ...state.profile,
            ...patch,
            updatedAtIso: new Date().toISOString(),
            isDemoProfile: true,
          },
        })),

      updateNotifications: (patch) =>
        set((state) => ({
          profile: {
            ...state.profile,
            notifications: {
              ...state.profile.notifications,
              ...patch,
            },
            updatedAtIso: new Date().toISOString(),
          },
        })),

      setAppearanceMode: (mode) =>
        set((state) => ({
          profile: {
            ...state.profile,
            appearanceMode: mode,
            updatedAtIso: new Date().toISOString(),
          },
        })),

      resetProfile: () =>
        set({
          profile: {
            ...DEFAULT_PROFILE,
            updatedAtIso: new Date().toISOString(),
          },
        }),
    }),
    {
      name: 'zestflow-profile-storage-v1',
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
    },
  ),
);
