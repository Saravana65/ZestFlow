import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedPressable } from '@/components/common/AnimatedPressable';
import { AppText } from '@/components/common/AppText';
import { useAppTheme, useHaptics } from '@/hooks';
import { LocalProfile } from '@/models';
import { colors, radius, shadows, spacing } from '@/theme';

import { ProfileAvatar } from './ProfileAvatar';

export interface ProfileHeaderProps {
  profile: LocalProfile;
  activeCampusLabel?: string;
  onEditPress: () => void;
}

export function ProfileHeader({
  profile,
  activeCampusLabel,
  onEditPress,
}: ProfileHeaderProps) {
  const { light } = useHaptics();
  const { palette, getCardDepthStyle } = useAppTheme();

  return (
    <View
      style={[
        styles.card,
        getCardDepthStyle('card'),
        {
          backgroundColor: palette.surface.card,
          borderColor: palette.border.subtle,
        },
      ]}
      testID="profile-header"
    >
      <ProfileAvatar
        displayName={profile.displayName}
        avatarId={profile.avatarId}
      />
      <View style={styles.info}>
        <AppText variant="h3" color={palette.text.primary} numberOfLines={1}>
          {profile.displayName}
        </AppText>
        <AppText variant="caption" color={palette.text.secondary} numberOfLines={1}>
          {activeCampusLabel ?? profile.preferredCampusName ?? 'Campus Prototype Account'}
        </AppText>
      </View>
      <AnimatedPressable
        accessibilityRole="button"
        accessibilityLabel="Edit local profile"
        onPress={() => {
          light();
          onEditPress();
        }}
        style={[styles.editBtn, { borderColor: palette.border.accent }]}
        testID="edit-profile-button"
      >
        <AppText variant="captionBold" color={palette.brand.primary}>
          EDIT
        </AppText>
      </AnimatedPressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface.card,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    ...shadows.sm,
  },
  info: {
    flex: 1,
    gap: 2,
  },
  editBtn: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
    backgroundColor: colors.brand.primaryTint,
  },
});
