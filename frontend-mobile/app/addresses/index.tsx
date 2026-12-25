import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import {
  AnimatedPressable,
  AppButton,
  AppText,
  IconButton,
  ScreenContainer,
} from '@/components';
import { useHaptics } from '@/hooks';
import { useLocationStore } from '@/stores';
import { colors, iconSizes, radius, shadows, spacing } from '@/theme';

export default function SavedAddressesScreen() {
  const { selection, light } = useHaptics();
  const savedLocations = useLocationStore((s) => s.savedLocations);
  const selectedLocation = useLocationStore((s) => s.selectedLocation);
  const setDefaultSavedLocation = useLocationStore((s) => s.setDefaultSavedLocation);
  const removeSavedLocation = useLocationStore((s) => s.removeSavedLocation);

  return (
    <ScreenContainer edges={['top', 'bottom']} style={styles.root}>
      <View style={styles.topBar}>
        <IconButton
          icon={<Ionicons name="arrow-back" size={iconSizes.md} color={colors.text.primary} />}
          accessibilityLabel="Go back"
          onPress={() => router.back()}
        />
        <AppText variant="title" style={styles.flex}>
          Saved Addresses
        </AppText>
        <AnimatedPressable
          onPress={() => {
            light();
            router.push('/addresses/edit');
          }}
          testID="add-address-button"
        >
          <AppText variant="captionBold" color={colors.brand.primary}>
            + ADD
          </AppText>
        </AnimatedPressable>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {savedLocations.length === 0 ? (
          <View style={styles.emptyCard} testID="saved-addresses-empty">
            <AppText variant="h3" align="center">
              No saved campus locations
            </AppText>
            <AppText variant="bodySmall" color={colors.text.secondary} align="center">
              Save a campus gate, hostel, or academic block for faster demo checkout.
            </AppText>
            <AppButton
              label="Add Campus Location"
              onPress={() => router.push('/addresses/edit')}
            />
          </View>
        ) : (
          savedLocations.map((loc) => {
            const isActive = selectedLocation?.id === loc.id;
            return (
              <View key={loc.id} style={[styles.card, isActive && styles.cardActive]} testID={`saved-address-${loc.id}`}>
                <View style={styles.rowTop}>
                  <View style={styles.flex}>
                    <AppText variant="subtitle">{loc.label}</AppText>
                    <AppText variant="caption" color={colors.text.secondary}>
                      {loc.categoryLabel} • {loc.buildingOrGate}
                    </AppText>
                    <AppText variant="caption" color={colors.text.tertiary}>
                      {loc.campusName}
                    </AppText>
                  </View>
                  {isActive ? (
                    <View style={styles.defaultBadge}>
                      <AppText variant="badge" color={colors.status.successDark}>
                        Default
                      </AppText>
                    </View>
                  ) : null}
                </View>

                <View style={styles.actionsRow}>
                  {!isActive ? (
                    <AnimatedPressable
                      onPress={() => {
                        selection();
                        setDefaultSavedLocation(loc.id);
                      }}
                      testID={`set-default-address-${loc.id}`}
                    >
                      <AppText variant="captionBold" color={colors.brand.primary}>
                        Set Default
                      </AppText>
                    </AnimatedPressable>
                  ) : null}
                  <AnimatedPressable
                    onPress={() => {
                      light();
                      router.push(`/addresses/edit?id=${loc.id}`);
                    }}
                    testID={`edit-address-${loc.id}`}
                  >
                    <AppText variant="captionBold" color={colors.text.secondary}>
                      Edit
                    </AppText>
                  </AnimatedPressable>
                  <AnimatedPressable
                    onPress={() => {
                      light();
                      removeSavedLocation(loc.id);
                    }}
                    testID={`remove-address-${loc.id}`}
                  >
                    <AppText variant="captionBold" color={colors.status.error}>
                      Remove
                    </AppText>
                  </AnimatedPressable>
                </View>
              </View>
            );
          })
        )}

        <AppButton
          label="Browse All 22 Campus Locations"
          variant="secondary"
          fullWidth
          onPress={() => router.push('/location/campus')}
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
    gap: spacing.md,
    paddingBottom: spacing.xxxl,
  },
  emptyCard: {
    padding: spacing.xl,
    borderRadius: radius.lg,
    backgroundColor: colors.surface.card,
    gap: spacing.md,
    alignItems: 'center',
  },
  card: {
    backgroundColor: colors.surface.card,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    gap: spacing.sm,
    ...shadows.sm,
  },
  cardActive: {
    borderColor: colors.brand.primary,
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  defaultBadge: {
    backgroundColor: colors.status.successBg,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: radius.xs,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.border.subtle,
    paddingTop: spacing.sm,
  },
});
