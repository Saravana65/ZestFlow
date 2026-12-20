import React, { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppButton, AppText } from '@/components/common';
import { LocationResultCard } from '@/components/location/LocationResultCard';
import { SearchHeader } from '@/components/search/SearchHeader';
import { useAppTheme, useResponsive } from '@/hooks';
import { CampusLocation } from '@/models';
import { customerOrders } from '@/services/repositories/customerOrders';
import { connectedCatalogueRepository } from '@/services/repositories/connectedCatalogueRepository';
import { useLocationStore } from '@/stores';
import { spacing } from '@/theme';

export function ConnectedLocationPicker() {
  const { palette } = useAppTheme();
  const { contentMaxWidth } = useResponsive();
  const [query, setQuery] = useState('');
  const [locations, setLocations] = useState<CampusLocation[]>([]);
  const [selected, setSelected] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const back = () => router.canGoBack() ? router.back() : router.replace('/home');
  useEffect(() => {
    const abort = new AbortController();
    void Promise.all([connectedCatalogueRepository.getLocations(abort.signal), customerOrders.load()]).then(([list, saved]) => {
      if (abort.signal.aborted) return;
      setLocations(list);
      setSelected(saved?.cart.location_id ?? '');
      setLoading(false);
      setError('');
    }).catch(() => {
      if (abort.signal.aborted) return;
      setError('Unable to load campus delivery locations.');
      setLoading(false);
    });
    return () => abort.abort();
  }, [retry]);
  const select = async (location: CampusLocation) => {
    if (loading) return;
    setLoading(true);
    try {
      const saved = await customerOrders.load();
      if (saved?.pending) {
        setError('Recover the pending order before changing your delivery location.');
        return;
      }
      await customerOrders.save({ ...(saved?.cart ?? { restaurant_id: '', items: [] }), location_id: location.id });
      useLocationStore.getState().confirmLocation(location);
      setSelected(location.id);
      back();
    } catch {
      setError('Could not save the delivery location. Retry.');
    } finally { setLoading(false); }
  };
  return <SafeAreaView style={{ flex: 1, backgroundColor: palette.background.canvas }}>
    <SearchHeader value={query} onChangeText={setQuery} onBackPress={back} autoFocus={false} placeholder="Search campus delivery gates" />
    <ScrollView contentContainerStyle={{ width: '100%', maxWidth: contentMaxWidth, alignSelf: 'center', padding: spacing.md, gap: spacing.md }}>
      <AppText variant="h2">Choose a delivery location</AppText>
      <AppText variant="bodySmall">Connected delivery supports the campus gates configured in the logistics engine.</AppText>
      {error ? <View style={{ gap: spacing.sm }}><AppText color={palette.status.error} accessibilityRole="alert">{error}</AppText><AppButton label="Retry" onPress={() => setRetry(n => n + 1)} /></View> : null}
      {loading && <AppText>Loading campus locations…</AppText>}
      {locations.filter(l => (l.label + ' ' + l.landmark).toLowerCase().includes(query.toLowerCase())).map(location =>
        <LocationResultCard key={location.id} location={location} isSelected={selected === location.id} onSelect={select} />)}
    </ScrollView>
  </SafeAreaView>;
}
