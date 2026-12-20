import { useConnectionStore } from '@/stores/useConnectionStore';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import {
  AppButton,
  AppText,
  DishRatingCard,
  IconButton,
  MorphingProgressButton,
  RestaurantRatingCard,
  ReviewConfirmationCard,
  ScreenContainer,
} from '@/components';
import { useHaptics } from '@/hooks';
import { Order, ReviewAspectRatings } from '@/models';
import {
  demoRepository,
  demoReviewService,
  DishReviewDraft,
  formatConnectedError,
  mapReceiptToOrder,
  submitOrderReviews,
} from '@/services';
import { customerOrders } from '@/services/repositories/customerOrders';
import { useOrderStore, useReviewStore } from '@/stores';
import { colors, iconSizes, radius, spacing } from '@/theme';

interface DishDraftState {
  rating: number | null;
  aspects: ReviewAspectRatings;
  tags: string[];
  comment: string;
}

export default function OrderReviewScreen() {
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const operatingMode = useConnectionStore((s) => s.operatingMode);
  const { success } = useHaptics();

  const localOrder = useOrderStore((s) => (orderId ? s.getOrderById(orderId) : undefined));
  const markOrderReviewed = useOrderStore((s) => s.markOrderReviewed);

  const [connectedOrder, setConnectedOrder] = useState<Order | undefined>(undefined);
  const [connectedLoading, setConnectedLoading] = useState(operatingMode === 'connected');
  const [connectedError, setConnectedError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    if (operatingMode !== 'connected' || !orderId) {
      setConnectedOrder(undefined);
      setConnectedLoading(false);
      setConnectedError(null);
      return;
    }
    let active = true;
    setConnectedLoading(true);
    setConnectedError(null);
    customerOrders
      .detail(orderId)
      .then((r) => {
        if (active) {
          setConnectedOrder(mapReceiptToOrder(r));
          setConnectedLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setConnectedOrder(undefined);
          setConnectedError(formatConnectedError(err, 'Could not load order for review.'));
          setConnectedLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [operatingMode, orderId, retryTick]);

  const order = operatingMode === 'connected' ? connectedOrder : localOrder;

  const reviews = useReviewStore((s) => s.reviews);
  const addReviews = useReviewStore((s) => s.addReviews);
  const hasRestaurantReviewForOrder = useReviewStore((s) => s.hasRestaurantReviewForOrder);
  const hasDishReviewForOrder = useReviewStore((s) => s.hasDishReviewForOrder);

  const [restRating, setRestRating] = useState<number | null>(null);
  const [restAspects, setRestAspects] = useState<ReviewAspectRatings>({});
  const [restTags, setRestTags] = useState<string[]>([]);
  const [restComment, setRestComment] = useState('');
  const [dishDrafts, setDishDrafts] = useState<Record<string, DishDraftState>>({});
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedCount, setSubmittedCount] = useState<number | null>(null);

  // Deduplicate customized variants of the same foodItemId so each dish is reviewed once per order
  const uniqueDishes = useMemo(() => {
    if (!order) return [];
    const seen = new Set<string>();
    const list: {
      foodItemId: string;
      name: string;
      dietaryType: (typeof order.items)[number]['dietaryType'];
      imageUrl?: number | string;
    }[] = [];
    for (const line of order.items) {
      if (seen.has(line.foodItemId)) continue;
      seen.add(line.foodItemId);
      const itemMeta =
        operatingMode === 'demo' ? demoRepository.getFoodItemById(line.foodItemId) : undefined;
      list.push({
        foodItemId: line.foodItemId,
        name: line.name,
        dietaryType: line.dietaryType,
        imageUrl: itemMeta?.imageUrl,
      });
    }
    return list;
  }, [operatingMode, order]);

  if (operatingMode === 'connected' && connectedLoading) {
    return (
      <ScreenContainer edges={['top', 'bottom']} style={styles.root}>
        <View style={styles.fallbackCard}>
          <ActivityIndicator size="large" color={colors.brand.primary} />
          <AppText variant="bodySmall" color={colors.text.secondary}>
            Loading order for review…
          </AppText>
        </View>
      </ScreenContainer>
    );
  }

  if (operatingMode === 'connected' && connectedError) {
    return (
      <ScreenContainer edges={['top', 'bottom']} style={styles.root}>
        <View style={styles.fallbackCard}>
          <AppText variant="h3">Could not load order</AppText>
          <AppText variant="bodySmall" color={colors.status.error}>
            {connectedError}
          </AppText>
          <AppButton label="Retry" onPress={() => setRetryTick((n) => n + 1)} />
        </View>
      </ScreenContainer>
    );
  }

  if (!order) {
    return (
      <ScreenContainer edges={['top', 'bottom']} style={styles.root}>
        <View style={styles.fallbackCard} testID="review-order-not-found">
          <AppText variant="h3">Order not found</AppText>
          <AppButton label="Back to Orders" onPress={() => router.replace('/(tabs)/orders')} />
        </View>
      </ScreenContainer>
    );
  }

  if (order.status !== 'DELIVERED') {
    return (
      <ScreenContainer edges={['top', 'bottom']} style={styles.root}>
        <View style={styles.topBar}>
          <IconButton
            icon={<Ionicons name="arrow-back" size={iconSizes.md} color={colors.text.primary} />}
            accessibilityLabel="Go back"
            onPress={() => router.back()}
          />
          <AppText variant="title">Rate Order</AppText>
        </View>
        <View style={styles.fallbackCard} testID="review-ineligible-order">
          <AppText variant="h3">Delivery not completed yet</AppText>
          <AppText variant="bodySmall" color={colors.text.secondary}>
            Only delivered orders can be reviewed.
          </AppText>
          <AppButton label="Track Order" onPress={() => router.replace(`/tracking/${order.id}`)} />
        </View>
      </ScreenContainer>
    );
  }

  const restaurantAlreadyReviewed =
    operatingMode === 'demo' && hasRestaurantReviewForOrder(order.id);
  const allCompleted =
    operatingMode === 'demo' &&
    restaurantAlreadyReviewed &&
    uniqueDishes.every((d) => hasDishReviewForOrder(order.id, d.foodItemId));

  const updatedAggregate = demoReviewService.getRestaurantAggregate(
    order.restaurantId,
    reviews,
  );

  const handleSubmit = async () => {
    if (submitting) return;
    if (operatingMode === 'connected') {
      if (!restRating) {
        setErrorMsg('Please select a star rating for the restaurant.');
        return;
      }
      setSubmitting(true);
      setErrorMsg(null);
      try {
        await customerOrders.review(order.id, restRating, restComment.trim());
        setSubmitting(false);
        success();
        setSubmittedCount(1);
      } catch (err) {
        setSubmitting(false);
        setErrorMsg(formatConnectedError(err, 'Unable to submit review to the server.'));
      }
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    const dishInputs: DishReviewDraft[] = [];
    for (const dish of uniqueDishes) {
      if (hasDishReviewForOrder(order.id, dish.foodItemId)) continue;
      const draft = dishDrafts[dish.foodItemId];
      if (draft?.rating) {
        dishInputs.push({
          foodItemId: dish.foodItemId,
          overallRating: draft.rating,
          aspects: draft.aspects,
          selectedTags: draft.tags,
          writtenFeedback: draft.comment,
        });
      }
    }

    const outcome = await submitOrderReviews({
      order,
      restaurantRating:
        !restaurantAlreadyReviewed && restRating ? restRating : undefined,
      restaurantAspects: restAspects,
      restaurantTags: restTags,
      restaurantFeedback: restComment,
      dishReviews: dishInputs,
      existingReviews: reviews,
      persistReviews: addReviews,
      onOrderReviewed: markOrderReviewed,
    });

    setSubmitting(false);
    if (!outcome.ok) {
      setErrorMsg(outcome.errors[0] ?? 'Unable to submit review.');
      return;
    }

    success();
    setSubmittedCount(outcome.createdReviews.length);
  };

  return (
    <ScreenContainer edges={['top', 'bottom']} style={styles.root}>
      <View style={styles.topBar}>
        <IconButton
          icon={<Ionicons name="arrow-back" size={iconSizes.md} color={colors.text.primary} />}
          accessibilityLabel="Go back"
          onPress={() => router.back()}
        />
        <View style={styles.flex}>
          <AppText variant="title" numberOfLines={1}>
            Rate Your Order
          </AppText>
          <AppText variant="caption" color={colors.text.secondary} numberOfLines={1}>
            {order.restaurantName} • {order.id}
          </AppText>
        </View>
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {submittedCount !== null ? (
            <ReviewConfirmationCard
              restaurantName={order.restaurantName}
              submittedCount={submittedCount}
              updatedLivePulseScore={updatedAggregate.livePulseScore}
              onViewRestaurant={() => router.replace(`/restaurant/${order.restaurantId}`)}
              onContinueBrowsing={() => router.replace('/(tabs)/home')}
            />
          ) : (
            <>
              <RestaurantRatingCard
                restaurantName={order.restaurantName}
                alreadyReviewed={restaurantAlreadyReviewed}
                overallRating={restRating}
                aspects={restAspects}
                selectedTags={restTags}
                comment={restComment}
                onChangeRating={setRestRating}
                onChangeAspect={(k, r) =>
                  setRestAspects((prev) => ({ ...prev, [k]: r }))
                }
                onToggleTag={(id) =>
                  setRestTags((prev) =>
                    prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id],
                  )
                }
                onChangeComment={setRestComment}
              />

              {uniqueDishes.map((dish) => {
                const draft = dishDrafts[dish.foodItemId] ?? {
                  rating: null,
                  aspects: {},
                  tags: [],
                  comment: '',
                };
                return (
                  <DishRatingCard
                    key={dish.foodItemId}
                    foodItemId={dish.foodItemId}
                    name={dish.name}
                    dietaryType={dish.dietaryType}
                    imageUrl={dish.imageUrl}
                    alreadyReviewed={hasDishReviewForOrder(order.id, dish.foodItemId)}
                    overallRating={draft.rating}
                    aspects={draft.aspects}
                    selectedTags={draft.tags}
                    comment={draft.comment}
                    onChangeRating={(r) =>
                      setDishDrafts((prev) => ({
                        ...prev,
                        [dish.foodItemId]: { ...draft, rating: r },
                      }))
                    }
                    onChangeAspect={(k, r) =>
                      setDishDrafts((prev) => ({
                        ...prev,
                        [dish.foodItemId]: {
                          ...draft,
                          aspects: { ...draft.aspects, [k]: r },
                        },
                      }))
                    }
                    onToggleTag={(tagId) =>
                      setDishDrafts((prev) => ({
                        ...prev,
                        [dish.foodItemId]: {
                          ...draft,
                          tags: draft.tags.includes(tagId)
                            ? draft.tags.filter((t) => t !== tagId)
                            : [...draft.tags, tagId],
                        },
                      }))
                    }
                    onChangeComment={(text) =>
                      setDishDrafts((prev) => ({
                        ...prev,
                        [dish.foodItemId]: { ...draft, comment: text },
                      }))
                    }
                  />
                );
              })}

              {errorMsg ? (
                <View style={styles.errorBox} testID="review-error-banner">
                  <AppText variant="bodySmall" color={colors.status.error}>
                    {errorMsg}
                  </AppText>
                </View>
              ) : null}

              {!allCompleted ? (
                <MorphingProgressButton
                  label="Submit Review"
                  processingLabel="Submitting Review..."
                  successLabel="Review Submitted"
                  failureLabel="Retry Review"
                  state={submitting ? 'processing' : errorMsg ? 'failure' : 'idle'}
                  onPress={handleSubmit}
                  testID="submit-review-button"
                />
              ) : (
                <AppButton
                  label="Reviewed — View Restaurant"
                  variant="secondary"
                  fullWidth
                  onPress={() => router.replace(`/restaurant/${order.restaurantId}`)}
                />
              )}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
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
  scrollContent: {
    padding: spacing.lg,
    gap: spacing.md,
    paddingBottom: spacing.xxxl,
  },
  fallbackCard: {
    margin: spacing.lg,
    padding: spacing.xl,
    borderRadius: radius.lg,
    backgroundColor: colors.surface.card,
    gap: spacing.md,
  },
  errorBox: {
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.status.errorBg,
    borderWidth: 1,
    borderColor: colors.status.error,
  },
});
