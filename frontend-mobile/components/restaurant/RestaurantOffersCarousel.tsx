import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { AnimatedPressable, AppButton, AppText } from '@/components/common';
import { BottomSheet } from '@/components/feedback';
import { Offer } from '@/models';
import { colors, iconSizes, radius, spacing } from '@/theme';
import { formatINR } from '@/utils';

export interface RestaurantOffersCarouselProps {
  offers: Offer[];
}

export function RestaurantOffersCarousel({ offers }: RestaurantOffersCarouselProps) {
  const [selectedOffer, setSelectedOffer] = useState<Offer | null>(null);

  if (offers.length === 0) return null;

  return (
    <View style={styles.wrapper}>
      <FlatList
        data={offers}
        horizontal
        showsHorizontalScrollIndicator={false}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => (
          <AnimatedPressable
            onPress={() => setSelectedOffer(item)}
            hapticFeedback
            accessibilityRole="button"
            accessibilityLabel={`Offer: ${item.title}, code ${item.code}`}
            style={styles.offerCard}
          >
            <View style={styles.iconCircle}>
              <MaterialCommunityIcons
                name="brightness-percent"
                size={iconSizes.md}
                color={colors.brand.primary}
              />
            </View>
            <View style={styles.textCol}>
              <AppText variant="subtitle" numberOfLines={1}>
                {item.title}
              </AppText>
              <AppText variant="caption" color={colors.text.tertiary} numberOfLines={1}>
                USE {item.code} • ABOVE {formatINR(item.minOrderAmount)}
              </AppText>
            </View>
          </AnimatedPressable>
        )}
      />

      <BottomSheet
        visible={selectedOffer !== null}
        onClose={() => setSelectedOffer(null)}
        title={selectedOffer?.title ?? 'Offer Details'}
      >
        {selectedOffer ? (
          <View style={styles.sheetBody}>
            <View style={styles.codeBox}>
              <AppText variant="overline" color={colors.brand.primary}>
                DEMO PROMO CODE
              </AppText>
              <AppText variant="h3">{selectedOffer.code}</AppText>
            </View>
            <AppText variant="bodySmall" color={colors.text.secondary}>
              {selectedOffer.subtitle}
            </AppText>
            <AppText variant="caption" color={colors.text.tertiary}>
              Minimum order value: {formatINR(selectedOffer.minOrderAmount)} • Demonstration
              offer only.
            </AppText>
            <AppButton
              label="Got It"
              fullWidth
              onPress={() => setSelectedOffer(null)}
            />
          </View>
        ) : null}
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginTop: spacing.sm,
  },
  listContent: {
    gap: spacing.sm,
  },
  offerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background.primary,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
    minWidth: 250,
  },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    backgroundColor: colors.brand.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textCol: {
    flex: 1,
    gap: spacing.xxs,
  },
  sheetBody: {
    gap: spacing.md,
  },
  codeBox: {
    backgroundColor: colors.brand.primaryTint,
    padding: spacing.md,
    borderRadius: radius.md,
    alignItems: 'center',
    gap: spacing.xxs,
  },
});
