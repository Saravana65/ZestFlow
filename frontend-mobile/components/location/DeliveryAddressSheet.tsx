import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AnimatedPressable, AppButton, AppText } from '@/components/common';
import { BottomSheet } from '@/components/feedback/BottomSheet';
import { useAppTheme, useHaptics } from '@/hooks';
import { demoRepository } from '@/services';
import { useLocationStore } from '@/stores';
import { iconSizes, radius, spacing } from '@/theme';

import { LocationPermissionBanner } from './LocationPermissionBanner';

export interface DeliveryAddressSheetProps {
  visible: boolean;
  onClose: () => void;
}

export function DeliveryAddressSheet({
  visible,
  onClose,
}: DeliveryAddressSheetProps) {
  const { palette } = useAppTheme();
  const { selection } = useHaptics();
  const savedLocations = useLocationStore((s) => s.savedLocations);
  const selectedLocation = useLocationStore((s) => s.selectedLocation);
  const selectLocation = useLocationStore((s) => s.selectLocation);

  const campusPicks = useMemo(() => demoRepository.getCampusLocations().slice(0, 4), []);

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Select Delivery Address"
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        testID="delivery-address-sheet"
      >
        <LocationPermissionBanner
          onFallbackManual={() => {
            onClose();
            router.push('/location/search');
          }}
        />

        <View style={styles.sectionHeader}>
          <AppText variant="overline" color={palette.text.tertiary}>
            SAVED ADDRESSES
          </AppText>
          <AnimatedPressable
            onPress={() => {
              onClose();
              router.push('/addresses');
            }}
            accessibilityRole="button"
          >
            <AppText variant="captionBold" color={palette.brand.primary}>
              View All
            </AppText>
          </AnimatedPressable>
        </View>

        {savedLocations.map((loc) => {
          const isSelected = selectedLocation?.id === loc.id;
          const isHostel = loc.categoryLabel.toLowerCase().includes('hostel');
          return (
            <View
              key={loc.id}
              style={[
                styles.rowCard,
                {
                  backgroundColor: isSelected ? palette.surface.warmTint : palette.surface.interactive,
                  borderColor: isSelected ? palette.brand.primary : palette.border.subtle,
                },
              ]}
            >
              <AnimatedPressable
                onPress={() => {
                  selection();
                  selectLocation(loc.id);
                  onClose();
                }}
                accessibilityRole="button"
                style={styles.rowMain}
              >
                <Ionicons
                  name={isHostel ? 'bed-outline' : 'school-outline'}
                  size={iconSizes.md}
                  color={isSelected ? palette.brand.primary : palette.text.secondary}
                />
                <View style={styles.rowText}>
                  <AppText variant="subtitle" color={palette.text.primary} numberOfLines={1}>
                    {loc.label}
                  </AppText>
                  <AppText variant="caption" color={palette.text.tertiary} numberOfLines={1}>
                    {loc.buildingOrGate} • {loc.campusName}
                  </AppText>
                </View>
              </AnimatedPressable>

              <AnimatedPressable
                onPress={() => {
                  onClose();
                  router.push('/addresses');
                }}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={`Edit ${loc.label}`}
                style={styles.editBtn}
              >
                <Ionicons name="create-outline" size={iconSizes.sm} color={palette.text.tertiary} />
              </AnimatedPressable>
            </View>
          );
        })}

        <AppText variant="overline" color={palette.text.tertiary} style={styles.subHeading}>
          CAMPUS DROP POINTS (DEMO)
        </AppText>

        {campusPicks.map((loc) => (
          <AnimatedPressable
            key={loc.id}
            onPress={() => {
              selection();
              selectLocation(loc.id);
              onClose();
            }}
            style={[
              styles.rowCard,
              {
                backgroundColor: palette.surface.card,
                borderColor: palette.border.subtle,
              },
            ]}
          >
            <Ionicons name="location-outline" size={iconSizes.md} color={palette.text.secondary} />
            <View style={styles.rowText}>
              <AppText variant="bodyMedium" color={palette.text.primary} numberOfLines={1}>
                {loc.label}
              </AppText>
              <AppText variant="caption" color={palette.text.tertiary} numberOfLines={1}>
                {loc.buildingOrGate}
              </AppText>
            </View>
          </AnimatedPressable>
        ))}

        <AppButton
          label="Pin on Google Maps"
          variant="primary"
          fullWidth
          onPress={() => {
            onClose();
            router.push('/location/picker');
          }}
        />

        <AppButton
          label="Enter Location Manually"
          variant="outline"
          fullWidth
          onPress={() => {
            onClose();
            router.push('/location/search');
          }}
        />
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.sm,
    paddingBottom: spacing.lg,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.xs,
  },
  subHeading: {
    marginTop: spacing.xs,
  },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.lg,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  rowMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  editBtn: {
    padding: spacing.xs,
  },
});
