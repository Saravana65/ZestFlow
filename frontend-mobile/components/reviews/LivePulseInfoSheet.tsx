import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AppButton } from '@/components/common/AppButton';
import { AppText } from '@/components/common/AppText';
import { BottomSheet } from '@/components/feedback/BottomSheet';
import { colors, radius, spacing } from '@/theme';

export interface LivePulseInfoSheetProps {
  visible: boolean;
  onClose: () => void;
}

const POINTS = [
  'Live-Pulse reflects recent kitchen feedback from completed local simulation orders.',
  'Newer feedback carries more importance than older feedback.',
  'Reviews older than 48 hours are automatically excluded from the Live-Pulse score.',
  'Limited recent feedback may not represent consistent long-term kitchen performance.',
];

export function LivePulseInfoSheet({
  visible,
  onClose,
}: LivePulseInfoSheetProps) {
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="About Live-Pulse"
    >
      <View style={styles.container} testID="live-pulse-info-sheet">
        <View style={styles.list}>
          {POINTS.map((point, index) => (
            <View key={point} style={styles.row}>
              <View style={styles.badge}>
                <AppText variant="badge" color={colors.brand.primary}>
                  {index + 1}
                </AppText>
              </View>
              <AppText variant="bodySmall" color={colors.text.secondary} style={styles.text}>
                {point}
              </AppText>
            </View>
          ))}
        </View>

        <View style={styles.noteBox}>
          <Ionicons name="information-circle-outline" size={18} color={colors.status.info} />
          <AppText variant="caption" color={colors.status.info} style={styles.text}>
            Prototype demonstration: scores are computed locally from verified simulation order reviews only.
          </AppText>
        </View>

        <AppButton label="Got It" fullWidth onPress={onClose} />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.md,
  },
  list: {
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  badge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.brand.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  text: {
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
