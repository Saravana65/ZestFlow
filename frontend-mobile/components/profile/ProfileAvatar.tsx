import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { ProfileAvatarOption } from '@/models';
import { colors } from '@/theme';

export interface ProfileAvatarProps {
  displayName: string;
  avatarId: ProfileAvatarOption;
  size?: number;
}

const AVATAR_ICONS: Record<Exclude<ProfileAvatarOption, 'initials'>, keyof typeof Ionicons.glyphMap> = {
  avatar_1: 'school-outline',
  avatar_2: 'fast-food-outline',
  avatar_3: 'bicycle-outline',
  avatar_4: 'sparkles-outline',
};

export function ProfileAvatar({
  displayName,
  avatarId,
  size = 54,
}: ProfileAvatarProps) {
  const initials =
    displayName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? '')
      .join('') || 'ZF';

  return (
    <View
      style={[
        styles.circle,
        { width: size, height: size, borderRadius: size / 2 },
      ]}
      testID="profile-avatar"
    >
      {avatarId === 'initials' ? (
        <AppText variant="h3" color={colors.brand.primaryDark}>
          {initials}
        </AppText>
      ) : (
        <Ionicons
          name={AVATAR_ICONS[avatarId]}
          size={Math.round(size * 0.5)}
          color={colors.brand.primaryDark}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    backgroundColor: colors.brand.primaryTint,
    borderWidth: 1.5,
    borderColor: colors.brand.primaryTintStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
