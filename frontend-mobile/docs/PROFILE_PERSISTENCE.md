# Profile Persistence (`stores/useProfileStore.ts`)

- Zustand `persist` store backed by `AsyncStorage` (`zestflow-profile-storage-v1`, `version: 1`).
- Persists `LocalProfile` (`displayName`, `nickname`, `avatarId`, `dietaryPreference`, `preferredLunchBreakId`, `preferCampusPool`, `reducedMotionOverride`, `notifications`).
- Application remains fully usable without editing or creating a custom profile.
