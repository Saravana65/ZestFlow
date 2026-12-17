import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import {
  AnimatedPressable,
  AppButton,
  AppText,
  IconButton,
  MorphButtonState,
  MorphingProgressButton,
  ProfileAvatar,
  ScreenContainer,
} from '@/components';
import { DEFAULT_LUNCH_BREAK_PRESETS } from '@/data/schedulingScenarios';
import { useHaptics } from '@/hooks';
import { DietaryPreference, ProfileAvatarOption } from '@/models';
import { useProfileStore } from '@/stores';
import { colors, iconSizes, radius, spacing, typographyVariants } from '@/theme';

const AVATAR_OPTIONS: { id: ProfileAvatarOption; label: string }[] = [
  { id: 'initials', label: 'Initials' },
  { id: 'avatar_1', label: 'Campus' },
  { id: 'avatar_2', label: 'Foodie' },
  { id: 'avatar_3', label: 'Rider' },
  { id: 'avatar_4', label: 'Spark' },
];

const DIETARY_OPTIONS: { id: DietaryPreference; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'veg', label: 'Veg Only' },
  { id: 'egg', label: 'Veg + Egg' },
  { id: 'non_veg', label: 'Non-Veg' },
];

export default function EditProfileScreen() {
  const { success } = useHaptics();
  const profile = useProfileStore((s) => s.profile);
  const updateProfile = useProfileStore((s) => s.updateProfile);

  const [displayName, setDisplayName] = useState(profile.displayName);
  const [nickname, setNickname] = useState(profile.nickname ?? '');
  const [avatarId, setAvatarId] = useState<ProfileAvatarOption>(profile.avatarId);
  const [dietaryPreference, setDietaryPreference] = useState<DietaryPreference>(
    profile.dietaryPreference,
  );
  const [lunchBreakId, setLunchBreakId] = useState<string>(
    profile.preferredLunchBreakId ?? 'lunch_break',
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<MorphButtonState>('idle');

  const handleSave = () => {
    if (saveState === 'processing') return;
    const trimmed = displayName.trim();
    if (trimmed.length < 2) {
      setErrorMsg('Display name must be at least 2 characters.');
      setSaveState('failure');
      return;
    }
    setErrorMsg(null);
    setSaveState('processing');
    updateProfile({
      displayName: trimmed.slice(0, 40),
      nickname: nickname.trim().slice(0, 24),
      avatarId,
      dietaryPreference,
      preferredLunchBreakId: lunchBreakId,
    });
    setSaveState('success');
    success();
    router.back();
  };

  return (
    <ScreenContainer edges={['top', 'bottom']} style={styles.root}>
      <View style={styles.topBar}>
        <IconButton
          icon={<Ionicons name="arrow-back" size={iconSizes.md} color={colors.text.primary} />}
          accessibilityLabel="Cancel editing"
          onPress={() => router.back()}
        />
        <AppText variant="title">Edit Local Profile</AppText>
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.content}
        >
          <View style={styles.avatarPreview}>
            <ProfileAvatar displayName={displayName || 'ZF'} avatarId={avatarId} size={72} />
            <View style={styles.chipRow}>
              {AVATAR_OPTIONS.map((opt) => (
                <AnimatedPressable
                  key={opt.id}
                  onPress={() => setAvatarId(opt.id)}
                  style={[styles.chip, avatarId === opt.id && styles.chipActive]}
                >
                  <AppText
                    variant="captionBold"
                    color={avatarId === opt.id ? colors.text.inverse : colors.text.secondary}
                  >
                    {opt.label}
                  </AppText>
                </AnimatedPressable>
              ))}
            </View>
          </View>

          <View style={styles.field}>
            <AppText variant="captionBold" color={colors.text.secondary}>
              DISPLAY NAME
            </AppText>
            <TextInput
              value={displayName}
              onChangeText={(t) => {
                setDisplayName(t);
                setErrorMsg(null);
              }}
              placeholder="Enter a local display name"
              placeholderTextColor={colors.text.muted}
              maxLength={40}
              style={styles.input}
              testID="edit-profile-name-input"
            />
          </View>

          <View style={styles.field}>
            <AppText variant="captionBold" color={colors.text.secondary}>
              NICKNAME (OPTIONAL)
            </AppText>
            <TextInput
              value={nickname}
              onChangeText={setNickname}
              placeholder="Optional student nickname"
              placeholderTextColor={colors.text.muted}
              maxLength={24}
              style={styles.input}
            />
          </View>

          <View style={styles.field}>
            <AppText variant="captionBold" color={colors.text.secondary}>
              DIETARY PREFERENCE (NON-MEDICAL)
            </AppText>
            <View style={styles.chipRow}>
              {DIETARY_OPTIONS.map((opt) => (
                <AnimatedPressable
                  key={opt.id}
                  onPress={() => setDietaryPreference(opt.id)}
                  style={[styles.chip, dietaryPreference === opt.id && styles.chipActive]}
                >
                  <AppText
                    variant="captionBold"
                    color={dietaryPreference === opt.id ? colors.text.inverse : colors.text.secondary}
                  >
                    {opt.label}
                  </AppText>
                </AnimatedPressable>
              ))}
            </View>
          </View>

          <View style={styles.field}>
            <AppText variant="captionBold" color={colors.text.secondary}>
              PREFERRED LUNCH BREAK
            </AppText>
            <View style={styles.chipRow}>
              {DEFAULT_LUNCH_BREAK_PRESETS.map((preset) => (
                <AnimatedPressable
                  key={preset.id}
                  onPress={() => setLunchBreakId(preset.id)}
                  style={[styles.chip, lunchBreakId === preset.id && styles.chipActive]}
                >
                  <AppText
                    variant="captionBold"
                    color={lunchBreakId === preset.id ? colors.text.inverse : colors.text.secondary}
                  >
                    {preset.label} ({preset.subtitle})
                  </AppText>
                </AnimatedPressable>
              ))}
            </View>
          </View>

          {errorMsg ? (
            <AppText variant="bodySmall" color={colors.status.error}>
              {errorMsg}
            </AppText>
          ) : null}

          <View style={styles.actions}>
            <MorphingProgressButton
              label="Save Profile"
              processingLabel="Saving Profile..."
              successLabel="Profile Saved"
              failureLabel="Check Name & Retry"
              state={saveState}
              onPress={handleSave}
              testID="save-profile-button"
            />
            <AppButton
              label="Cancel"
              variant="secondary"
              fullWidth
              onPress={() => router.back()}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background.secondary,
  },
  flex: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.background.primary,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.subtle,
  },
  content: {
    padding: spacing.lg,
    gap: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  avatarPreview: {
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface.card,
    padding: spacing.lg,
    borderRadius: radius.lg,
  },
  field: {
    gap: spacing.xs,
  },
  input: {
    ...typographyVariants.body,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border.default,
    backgroundColor: colors.surface.card,
    color: colors.text.primary,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.md,
    backgroundColor: colors.surface.card,
    borderWidth: 1,
    borderColor: colors.border.subtle,
  },
  chipActive: {
    backgroundColor: colors.brand.primary,
    borderColor: colors.brand.primary,
  },
  actions: {
    gap: spacing.sm,
  },
});
