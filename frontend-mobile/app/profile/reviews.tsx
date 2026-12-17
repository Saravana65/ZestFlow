import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import {
  AppText,
  IconButton,
  ReviewList,
  ScreenContainer,
} from '@/components';
import { useReviewStore } from '@/stores';
import { colors, iconSizes, spacing } from '@/theme';

export default function MyReviewsScreen() {
  // Personal review history includes user-submitted local simulation reviews only (never fixtures)
  const reviews = useReviewStore((s) => s.reviews);

  return (
    <ScreenContainer edges={['top', 'bottom']} style={styles.root}>
      <View style={styles.topBar}>
        <IconButton
          icon={<Ionicons name="arrow-back" size={iconSizes.md} color={colors.text.primary} />}
          accessibilityLabel="Go back"
          onPress={() => router.back()}
        />
        <View style={styles.flex}>
          <AppText variant="title">My Reviews</AppText>
          <AppText variant="caption" color={colors.text.secondary}>
            Verified simulation reviews submitted on this device
          </AppText>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <ReviewList
          reviews={reviews}
          emptyMessage="You have not submitted any verified simulation reviews yet."
        />
      </ScrollView>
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
    paddingBottom: spacing.xxxl,
  },
});
