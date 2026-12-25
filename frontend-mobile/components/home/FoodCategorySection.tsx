import { MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { AnimatedPressable, AppText, SectionHeader } from '@/components/common';
import { FoodImage } from '@/components/food';
import { ElasticScrollContainer, MaskedEdgeContainer } from '@/components/motion';
import { useAppTheme } from '@/hooks';
import { FoodCategory } from '@/models';
import { colors, iconSizes, imageAspectRatios, layout, radius, spacing } from '@/theme';

export interface FoodCategorySectionProps {
  title?: string;
  categories: FoodCategory[];
  onCategoryPress?: (category: FoodCategory) => void;
}

export function FoodCategorySection({
  title = "What's on your mind?",
  categories,
  onCategoryPress,
}: FoodCategorySectionProps) {
  const { palette } = useAppTheme();

  if (categories.length === 0) {
    return (
      <View style={styles.emptyWrap}>
        <AppText variant="caption" color={palette.text.tertiary}>
          No food categories available in demonstration dataset.
        </AppText>
      </View>
    );
  }

  return (
    <View style={styles.wrapper}>
      <View style={styles.headerPad}>
        <SectionHeader title={title} />
      </View>

      <MaskedEdgeContainer fadeWidth={18}>
        <ElasticScrollContainer direction="horizontal">
          <FlatList
            data={categories}
            horizontal
            showsHorizontalScrollIndicator={false}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            renderItem={({ item }) => (
              <AnimatedPressable
                onPress={() => onCategoryPress?.(item)}
                hapticFeedback
                accessibilityRole="button"
                accessibilityLabel={`Browse ${item.name}`}
                style={styles.itemCard}
              >
                <View style={styles.imageFrame}>
                  {item.imageUrl ? (
                    <FoodImage
                      uri={item.imageUrl}
                      aspectRatio={imageAspectRatios.square}
                      borderRadius={radius.pill}
                      accessibilityLabel={item.name}
                      style={styles.circleImage}
                    />
                  ) : (
                    <View
                      style={[
                        styles.iconFallback,
                        {
                          backgroundColor: palette.surface.warmTint,
                          borderColor: palette.border.subtle,
                          borderWidth: 1,
                        },
                      ]}
                    >
                      <MaterialCommunityIcons
                        name={(item.iconName ?? 'silverware-fork-knife') as keyof typeof MaterialCommunityIcons.glyphMap}
                        size={iconSizes.xl}
                        color={palette.brand.primary}
                      />
                    </View>
                  )}
                </View>
                <AppText
                  variant="captionBold"
                  color={palette.text.secondary}
                  align="center"
                  numberOfLines={1}
                >
                  {item.name}
                </AppText>
              </AnimatedPressable>
            )}
          />
        </ElasticScrollContainer>
      </MaskedEdgeContainer>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: spacing.md,
  },
  headerPad: {
    paddingHorizontal: layout.screenHorizontal,
  },
  listContent: {
    paddingHorizontal: layout.screenHorizontal,
    gap: spacing.md,
  },
  itemCard: {
    width: 78,
    alignItems: 'center',
    gap: spacing.xs,
  },
  imageFrame: {
    width: 70,
    height: 70,
    borderRadius: radius.pill,
    backgroundColor: colors.background.primary,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    overflow: 'hidden',
  },
  circleImage: {
    width: '100%',
    height: '100%',
  },
  iconFallback: {
    width: '100%',
    height: '100%',
    backgroundColor: colors.brand.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyWrap: {
    paddingHorizontal: layout.screenHorizontal,
    paddingVertical: spacing.sm,
  },
});
