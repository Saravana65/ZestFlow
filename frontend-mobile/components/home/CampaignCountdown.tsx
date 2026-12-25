import React, { useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { colors, radius, spacing } from '@/theme';

export interface CampaignCountdownProps {
  expiresAtIso: string;
  onExpire?: () => void;
  testID?: string;
}

export function formatRemainingTime(remainingMs: number): string {
  const totalSec = Math.max(0, Math.floor(remainingMs / 1000));
  const days = Math.floor(totalSec / 86400);
  const hrs = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (days >= 1) {
    return `${days}d ${hrs}h ${mins}m`;
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
}

/**
 * Genuine timestamp-driven countdown. Stops cleanly at 00:00:00, notifies onExpire,
 * recalculates on foreground resume, and never resets on page refresh.
 */
export function CampaignCountdown({
  expiresAtIso,
  onExpire,
  testID = 'campaign-countdown',
}: CampaignCountdownProps) {
  const targetMs = Date.parse(expiresAtIso);
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;
  const [remainingMs, setRemainingMs] = useState<number>(() =>
    Number.isFinite(targetMs) ? Math.max(0, targetMs - Date.now()) : 0,
  );

  useEffect(() => {
    if (!Number.isFinite(targetMs)) {
      setRemainingMs(0);
      return;
    }

    const sync = () => {
      const next = Math.max(0, targetMs - Date.now());
      setRemainingMs(next);
      if (next <= 0) {
        onExpireRef.current?.();
      }
    };

    sync();
    const interval = setInterval(() => {
      const next = Math.max(0, targetMs - Date.now());
      setRemainingMs(next);
      if (next <= 0) {
        clearInterval(interval);
        onExpireRef.current?.();
      }
    }, 1000);

    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') sync();
    });

    return () => {
      clearInterval(interval);
      sub.remove();
    };
  }, [targetMs]);

  if (remainingMs <= 0) {
    return null;
  }

  return (
    <View style={styles.pill} testID={testID}>
      <AppText variant="overline" color={colors.text.inverse}>
        Ends in {formatRemainingTime(remainingMs)}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    backgroundColor: 'rgba(16, 17, 20, 0.72)',
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.pill,
    alignSelf: 'flex-start',
  },
});
