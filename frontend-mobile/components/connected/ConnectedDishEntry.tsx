import React, { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { AppButton, AppText, ScreenContainer } from '@/components/common';
import { connectedCatalogueRepository } from '@/services/repositories/connectedCatalogueRepository';
import { ConnectedFlow } from './ConnectedFlow';

export function ConnectedDishEntry({ id }: { id: string }) {
  const [restaurant, setRestaurant] = useState<string>();
  const [message, setMessage] = useState('Loading connected dish…');
  useEffect(() => {
    const abort = new AbortController();
    connectedCatalogueRepository.search('', undefined, abort.signal).then(result => {
      if (abort.signal.aborted) return;
      const item = result.items.find(x => x.id === id);
      if (item) setRestaurant(item.restaurantId);
      else setMessage('This dish is not available in the connected catalogue.');
    }).catch(() => { if (!abort.signal.aborted) setMessage('Could not load the connected dish.'); });
    return () => abort.abort();
  }, [id]);
  if (restaurant) return <ConnectedFlow initialPage="menu" restaurant={restaurant} />;
  return <ScreenContainer><AppText>{message}</AppText><AppButton label="Open restaurants" onPress={() => router.replace('/(tabs)/food')} /></ScreenContainer>;
}
