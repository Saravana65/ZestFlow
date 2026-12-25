import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AppButton } from '@/components/common/AppButton';
import { AppText } from '@/components/common/AppText';
import { BottomSheet } from '@/components/feedback/BottomSheet';
import { ReorderPreview } from '@/services/reorderService';
import { colors, radius, spacing } from '@/theme';
import { formatINR } from '@/utils';

export interface ReorderConfirmationSheetProps {
  visible: boolean;
  preview: ReorderPreview | null;
  onConfirm: () => void;
  onClose: () => void;
}

export function ReorderConfirmationSheet({
  visible,
  preview,
  onConfirm,
  onClose,
}: ReorderConfirmationSheetProps) {
  if (!preview) return null;

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={`Reorder from ${preview.restaurantName}`}
    >
      <View style={styles.container} testID="reorder-confirmation-sheet">
        {!preview.restaurantAvailable ? (
          <View style={styles.warnBox}>
            <AppText variant="bodySmall" color={colors.status.error}>
              This restaurant is currently closed in the demonstration schedule.
            </AppText>
          </View>
        ) : null}

        {preview.hasCartConflict ? (
          <View style={styles.warnBox}>
            <AppText variant="bodySmall" color={colors.brand.gold}>
              Your cart currently has items from another restaurant. Confirming will replace your current cart.
            </AppText>
          </View>
        ) : null}

        {preview.eligibleLines.length > 0 ? (
          <View style={styles.section}>
            <AppText variant="captionBold" color={colors.text.secondary}>
              AVAILABLE ITEMS ({preview.eligibleLines.length})
            </AppText>
            {preview.eligibleLines.map((line) => (
              <View key={line.snapshot.lineId} style={styles.row}>
                <View style={styles.flex}>
                  <AppText variant="bodySmall">
                    {line.snapshot.quantity} × {line.foodItem.name}
                  </AppText>
                  {line.priceChanged ? (
                    <AppText variant="caption" color={colors.brand.primaryDark}>
                      Price updated: {formatINR(line.snapshot.lineTotal)} → {formatINR(line.currentLineTotal)}
                    </AppText>
                  ) : null}
                </View>
                <AppText variant="bodySmall">{formatINR(line.currentLineTotal)}</AppText>
              </View>
            ))}
          </View>
        ) : null}

        {preview.unavailableLines.length > 0 ? (
          <View style={styles.section}>
            <AppText variant="captionBold" color={colors.status.error}>
              UNAVAILABLE ITEMS ({preview.unavailableLines.length})
            </AppText>
            {preview.unavailableLines.map((line) => (
              <AppText key={line.snapshot.lineId} variant="caption" color={colors.text.tertiary}>
                • {line.snapshot.name}: {line.reason}
              </AppText>
            ))}
          </View>
        ) : null}

        <View style={styles.totalRow}>
          <AppText variant="subtitle">Estimated New Subtotal</AppText>
          <AppText variant="title">{formatINR(preview.estimatedNewSubtotal)}</AppText>
        </View>

        <View style={styles.actions}>
          <AppButton
            label={preview.hasCartConflict ? 'Replace Cart & Add Items' : 'Add Items to Cart'}
            fullWidth
            disabled={!preview.canReorder}
            onPress={onConfirm}
          />
          <AppButton label="Cancel" variant="secondary" fullWidth onPress={onClose} />
        </View>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.md,
  },
  flex: {
    flex: 1,
  },
  warnBox: {
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.brand.goldTint,
    borderWidth: 1,
    borderColor: colors.brand.gold,
  },
  section: {
    gap: spacing.xs,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: colors.border.subtle,
    paddingTop: spacing.sm,
  },
  actions: {
    gap: spacing.xs,
  },
});
