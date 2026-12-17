import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AppButton } from '@/components/common/AppButton';
import { AppText } from '@/components/common/AppText';
import { BottomSheet } from '@/components/feedback/BottomSheet';
import { colors, radius, spacing } from '@/theme';

export interface CampusPoolInfoSheetProps {
  visible: boolean;
  onClose: () => void;
}

const STEPS = [
  'Choose a campus delivery location such as a hostel gate or academic block.',
  'Select Campus Pool during checkout when compatible orders are available.',
  'Compatible orders heading to nearby campus points may share a delivery.',
  'Delivery time and food freshness are checked so sensitive dishes stay fresh.',
  'Pick up your order at the designated campus drop point.',
];

export function CampusPoolInfoSheet({
  visible,
  onClose,
}: CampusPoolInfoSheetProps) {
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="How Campus Pool Works"
    >
      <View style={styles.container} testID="campus-pool-info-sheet">
        <View style={styles.stepsList}>
          {STEPS.map((step, index) => (
            <View key={step} style={styles.stepRow}>
              <View style={styles.stepBadge}>
                <AppText variant="badge" color={colors.brand.primary}>
                  {index + 1}
                </AppText>
              </View>
              <AppText variant="bodySmall" color={colors.text.secondary} style={styles.stepText}>
                {step}
              </AppText>
            </View>
          ))}
        </View>

        <View style={styles.noteBox}>
          <Ionicons name="information-circle-outline" size={18} color={colors.status.info} />
          <AppText variant="caption" color={colors.status.info} style={styles.stepText}>
            Prototype demonstration: matching, delivery savings, and additional minutes are simulated locally and are not guaranteed.
          </AppText>
        </View>

        <AppButton label="Continue" fullWidth onPress={onClose} />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.md,
  },
  stepsList: {
    gap: spacing.sm,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  stepBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.brand.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  stepText: {
    flex: 1,
  },
  noteBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.status.infoBg,
  },
});
