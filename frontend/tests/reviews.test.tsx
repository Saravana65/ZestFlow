import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import {
  CUSTOMER_SESSION_HEADER,
  getCustomerSessionId,
  resetCustomerSessionForTests,
} from '../src/utils/customerSession';
import { OrderReviewEligibilitySchema, ReviewListResponseSchema } from '../src/schemas/reviews';
import * as apiClient from '../src/services/apiClient';
import { RestaurantCard } from '../src/features/storefront/RestaurantCard';
import { ReviewSummary } from '../src/features/reviews/ReviewSummary';
import { ReviewList } from '../src/features/reviews/ReviewList';
import { PreOrderQualityCard } from '../src/features/reviews/PreOrderQualityCard';
import { WriteReviewDialog } from '../src/features/reviews/WriteReviewDialog';
import { OrdersPage } from '../src/features/orders/OrdersPage';

describe('Phase 8G.2 Live Customer Reviews & Pre-Order Quality Intelligence', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    resetCustomerSessionForTests();
  });

  it('generates and persists a stable customer session ID', () => {
    const s1 = getCustomerSessionId();
    const s2 = getCustomerSessionId();
    expect(s1).toMatch(/^sess_/);
    expect(s2).toBe(s1);
  });

  it('attaches X-Customer-Session header to order creation and review requests', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          order_id: 'ORD_201',
          state: 'KOT_FIRED_PREPARING',
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    await apiClient.createOrder({
      restaurant_id: 'REST_MEHFIL',
      menu_item_id: 'ITEM_MEHFIL_CHICKEN_BIRYANI',
      location_id: 'LOC_HOSTEL_GATE_2',
      target_time: null,
    });

    const callInit = fetchMock.mock.calls[0]?.[1];
    const headers = callInit?.headers as Record<string, string>;
    expect(headers[CUSTOMER_SESSION_HEADER]).toMatch(/^sess_/);
  });

  it('validates ReviewListResponseSchema and OrderReviewEligibilitySchema', () => {
    const listParsed = ReviewListResponseSchema.safeParse({
      restaurant_id: 'REST_MEHFIL',
      restaurant_name: 'Mehfil Biryani',
      historical_average_rating: 4.3,
      total_review_count: 1,
      recent_48h_average_rating: 4.3,
      recent_48h_review_count: 1,
      live_pulse_score: 4.3,
      confidence: 'LOW',
      rating_distribution: { '4': 1 },
      positive_tags: ['FRESH_FOOD'],
      critical_tags: [],
      reviews: [
        {
          review_id: 'REV_1',
          restaurant_id: 'REST_MEHFIL',
          restaurant_name: 'Mehfil Biryani',
          review_scope: 'RESTAURANT',
          food_item: 'Chicken Dum Biryani',
          reviewer_display_name: 'Aarav',
          rating: 4,
          sentiment_category: 'POSITIVE',
          review_text: 'Fresh and hot delivery.',
          quality_tags: ['FRESH_FOOD'],
          created_at: '2026-12-13T10:00:00+05:30',
          verified_order: true,
          is_demo_review: false,
        },
      ],
      total: 1,
      limit: 10,
      offset: 0,
      has_more: false,
      data_status: 'AVAILABLE',
    });
    expect(listParsed.success).toBe(true);

    const eligParsed = OrderReviewEligibilitySchema.safeParse({
      order_id: 'ORD_201',
      order_state: 'DELIVERED',
      can_review_restaurant: true,
      can_review_food_item: true,
      restaurant_review_submitted: false,
      food_item_review_submitted: false,
    });
    expect(eligParsed.success).toBe(true);
  });

  it('renders RestaurantCard with actual review_summary or "No reviews yet"', () => {
    const baseRestaurant = {
      restaurant_id: 'REST_MEHFIL',
      name: 'Mehfil Biryani',
      cuisine_categories: ['Biryani'],
      image_url: 'https://example.com/img.jpg',
      coords: [17.516, 78.627] as [number, number],
      available: true,
      estimated_kpt_mins: 14,
      campus_zone_id: 'ZONE_NORTH_HOSTELS',
      address: 'Keesara',
      live_pulse_score: null,
      review_tags: [],
      is_demo_catalogue: true,
    };

    const { rerender } = render(<RestaurantCard restaurant={baseRestaurant} onSelect={vi.fn()} />);
    expect(screen.getByText('No reviews yet')).toBeTruthy();

    rerender(
      <RestaurantCard
        restaurant={{
          ...baseRestaurant,
          review_summary: {
            restaurant_id: 'REST_MEHFIL',
            average_rating: 4.5,
            total_review_count: 12,
            recent_review_count: 0,
            rating_distribution: {},
            positive_tags: [],
            critical_tags: [],
            confidence: 'MEDIUM',
            data_status: 'AVAILABLE',
          },
        }}
        onSelect={vi.fn()}
      />,
    );
    expect(screen.getByText('4.5')).toBeTruthy();
    expect(screen.getByText('(12)')).toBeTruthy();
  });

  it('renders null Kitchen Pulse message and critical advisory in ReviewSummary', () => {
    render(
      <ReviewSummary
        historicalAverage={3.2}
        totalCount={4}
        recentAverage={2.8}
        recentCount={2}
        livePulseScore={null}
        confidence="INSUFFICIENT_DATA"
        criticalTags={['FOOD_ARRIVED_COLD']}
      />,
    );
    expect(screen.getByText('Not enough recent reviews to calculate Kitchen Pulse.')).toBeTruthy();
    expect(screen.getByText(/Recent customers have reported quality concerns/i)).toBeTruthy();
  });

  it('supports ReviewList filters and Load More pagination', () => {
    const onLoadMore = vi.fn();
    const onSentimentChange = vi.fn();
    render(
      <ReviewList
        reviews={[]}
        loading={false}
        error={null}
        hasMore={true}
        sort="latest"
        sentiment="all"
        recentOnly={false}
        onSortChange={vi.fn()}
        onSentimentChange={onSentimentChange}
        onRecentOnlyChange={vi.fn()}
        onRefresh={vi.fn()}
        onLoadMore={onLoadMore}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Critical' }));
    expect(onSentimentChange).toHaveBeenCalledWith('critical');
    fireEvent.click(screen.getByRole('button', { name: 'Load More' }));
    expect(onLoadMore).toHaveBeenCalledTimes(1);
  });

  it('validates review text and handles HTTP 409 in WriteReviewDialog', async () => {
    const onSubmitted = vi.fn();
    const submitSpy = vi
      .spyOn(apiClient, 'submitOrderReview')
      .mockRejectedValueOnce(new apiClient.ApiError('CONFLICT', 409, 'Already reviewed'));

    render(
      <WriteReviewDialog
        open={true}
        orderId="ORD_201"
        scope="FOOD_ITEM"
        targetLabel="Chicken Dum Biryani"
        onClose={vi.fn()}
        onSubmitted={onSubmitted}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Submit Review' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/between 3 and 2000 characters/i);

    fireEvent.change(screen.getByLabelText('Your Review'), {
      target: { value: 'Fresh and hot biryani.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Submit Review' }));

    await waitFor(() => {
      expect(submitSpy).toHaveBeenCalledTimes(1);
      expect(onSubmitted).toHaveBeenCalledTimes(1);
    });
  });

  it('renders PreOrderQualityCard with food rating, Kitchen Pulse, and View Latest Reviews', () => {
    const onView = vi.fn();
    render(
      <PreOrderQualityCard
        foodItemName="Chicken Dum Biryani"
        itemSummary={{
          restaurant_id: 'REST_MEHFIL',
          menu_item_id: 'ITEM_MEHFIL_CHICKEN_BIRYANI',
          average_rating: 4.6,
          total_review_count: 8,
          recent_review_count: 2,
          rating_distribution: {},
          positive_tags: ['FRESH_FOOD'],
          critical_tags: [],
          confidence: 'MEDIUM',
          data_status: 'AVAILABLE',
        }}
        restaurantPulseScore={4.4}
        onViewLatestReviews={onView}
      />,
    );
    expect(screen.getByText(/Quality Insights · Chicken Dum Biryani/i)).toBeTruthy();
    expect(screen.getByText('4.6')).toBeTruthy();
    expect(screen.getByText(/Kitchen Pulse: 4.4/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'View Latest Reviews' }));
    expect(onView).toHaveBeenCalledTimes(1);
  });

  it('renders independent Review Food Item and Review Restaurant buttons on delivered orders', async () => {
    vi.spyOn(apiClient, 'fetchOrders').mockResolvedValue({
      orders: [
        {
          order_id: 'ORD_DEL_1',
          rider_id: 'R1',
          restaurant: 'Mehfil Biryani',
          food_item: 'Chicken Dum Biryani',
          location: 'Hostel Gate 2',
          restaurant_coords: [17.516, 78.627],
          drop_coords: [17.524, 78.634],
          state: 'DELIVERED',
          created_at: '2026-12-13T10:00:00+05:30',
          target_time: null,
          kot_trigger_time: '2026-12-13T10:00:00+05:30',
          kot_fired: true,
          kpt_remaining_mins: 0,
          kpt_total_mins: 14,
          live_eta_mins: 0,
          freshness_limit_mins: 30,
          freshness_remaining_mins: 20,
          freshness_violated: false,
          live_pulse_score: null,
          review_tags: [],
          is_pooled: false,
          pool_id: null,
          executed_algorithm: 'A_STAR',
          rider_coords: null,
          route_coords: [],
          restaurant_id: 'REST_MEHFIL',
          menu_item_id: 'ITEM_MEHFIL_CHICKEN_BIRYANI',
          location_id: 'LOC_HOSTEL_GATE_2',
          campus_zone_id: 'ZONE_NORTH_HOSTELS',
          price_inr: 249,
          dietary_type: 'NON_VEG',
        },
      ],
      total: 1,
      counts: { total: 1, active: 0, scheduled: 0, completed: 1, cancelled: 0 },
    });

    vi.spyOn(apiClient, 'fetchOrderReviewEligibility').mockResolvedValue({
      order_id: 'ORD_DEL_1',
      order_state: 'DELIVERED',
      can_review_restaurant: true,
      can_review_food_item: true,
      restaurant_review_submitted: false,
      food_item_review_submitted: false,
    });

    render(<OrdersPage snapshot={null} initialTab="all" onNavigate={vi.fn()} />);

    const foodBtn = await screen.findByRole('button', { name: 'Review Food Item' });
    const restBtn = screen.getByRole('button', { name: 'Review Restaurant' });
    expect(foodBtn).toBeTruthy();
    expect(restBtn).toBeTruthy();

    fireEvent.click(restBtn);
    expect(await screen.findByText('Write a Restaurant Review')).toBeTruthy();
  });
});
