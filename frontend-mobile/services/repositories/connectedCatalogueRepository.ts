import { CampusLocation, FoodItem, Restaurant } from '@/models';
import { apiClient } from '@/services/api/apiClient';
import {
  validateCampusLocationsResponse,
  validateCategoriesListResponse,
  validateRestaurantDetailResponse,
  validateRestaurantMenuResponse,
  validateRestaurantsListResponse,
  validateSearchResponse,
} from '@/services/api/apiResponseValidation';
import {
  BackendCampusLocationsResponse,
  BackendCategoriesListResponse,
  BackendRestaurantDetailResponse,
  BackendRestaurantMenuResponse,
  BackendRestaurantsListResponse,
  BackendSearchResponse,
} from '@/services/api/apiTypes';

import {
  mapBackendLocationToMobile,
  mapBackendMenuItemToMobile,
  mapBackendRestaurantToMobile,
} from './catalogueMappings';

export interface ConnectedRestaurantDetail {
  restaurant: Restaurant;
  menu: FoodItem[];
  pulse: BackendRestaurantDetailResponse['pulse'];
}

export interface ConnectedSearchResults {
  query: string;
  restaurants: Restaurant[];
  items: FoodItem[];
}

export class ConnectedCatalogueRepository {
  public async getRestaurants(
    signal?: AbortSignal,
    baseUrlOverride?: string,
    coords?: { lat: number; lon: number },
  ): Promise<Restaurant[]> {
    const qs = coords ? `?lat=${encodeURIComponent(String(coords.lat))}&lon=${encodeURIComponent(String(coords.lon))}` : '';
    const res = await apiClient.get<BackendRestaurantsListResponse>(`/restaurants${qs}`, {
      signal,
      validate: validateRestaurantsListResponse,
      baseUrlOverride,
    });
    return res.restaurants.map(mapBackendRestaurantToMobile);
  }

  public async getRestaurantDetail(
    restaurantId: string,
    signal?: AbortSignal,
    baseUrlOverride?: string,
    coords?: { lat: number; lon: number },
  ): Promise<ConnectedRestaurantDetail> {
    const qs = coords ? `?lat=${encodeURIComponent(String(coords.lat))}&lon=${encodeURIComponent(String(coords.lon))}` : '';
    const res = await apiClient.get<BackendRestaurantDetailResponse>(
      `/restaurants/${encodeURIComponent(restaurantId)}${qs}`,
      {
        signal,
        validate: validateRestaurantDetailResponse,
        baseUrlOverride,
      },
    );
    return {
      restaurant: mapBackendRestaurantToMobile(res.restaurant),
      menu: res.menu.map((item) => mapBackendMenuItemToMobile(item, res.restaurant.name)),
      pulse: res.pulse,
    };
  }

  public async getRestaurantMenu(
    restaurantId: string,
    signal?: AbortSignal,
    baseUrlOverride?: string,
  ): Promise<FoodItem[]> {
    const res = await apiClient.get<BackendRestaurantMenuResponse>(
      `/restaurants/${encodeURIComponent(restaurantId)}/menu`,
      {
        signal,
        validate: validateRestaurantMenuResponse,
        baseUrlOverride,
      },
    );
    return res.items.map((item) => mapBackendMenuItemToMobile(item, res.restaurant_name));
  }

  public async getCategories(
    signal?: AbortSignal,
    baseUrlOverride?: string,
  ): Promise<BackendCategoriesListResponse['categories']> {
    const res = await apiClient.get<BackendCategoriesListResponse>('/categories', {
      signal,
      validate: validateCategoriesListResponse,
      baseUrlOverride,
    });
    return res.categories;
  }

  public async search(
    query: string,
    dietary?: 'VEG' | 'NON_VEG',
    signal?: AbortSignal,
    baseUrlOverride?: string,
    maxPriceInr?: number,
  ): Promise<ConnectedSearchResults> {
    const params = new URLSearchParams({ q: query });
    if (dietary) params.set('dietary', dietary);
    if (maxPriceInr !== undefined && maxPriceInr > 0) params.set('max_price_inr', String(maxPriceInr));
    const res = await apiClient.get<BackendSearchResponse>(
      `/search?${params.toString()}`,
      {
        signal,
        validate: validateSearchResponse,
        baseUrlOverride,
      },
    );
    return {
      query: res.query,
      restaurants: res.restaurants.map(mapBackendRestaurantToMobile),
      items: res.items.map((item) => mapBackendMenuItemToMobile(item)),
    };
  }

  public async getLocations(
    signal?: AbortSignal,
    baseUrlOverride?: string,
  ): Promise<CampusLocation[]> {
    const res = await apiClient.get<BackendCampusLocationsResponse>('/locations', {
      signal,
      validate: validateCampusLocationsResponse,
      baseUrlOverride,
    });
    return res.locations.map(mapBackendLocationToMobile);
  }
}

export const connectedCatalogueRepository = new ConnectedCatalogueRepository();
