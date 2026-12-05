import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';
import * as Notifications from 'expo-notifications';

import { Button, Icon, T } from '@/components/ui';
import { ApiError, getDocuments, getMe } from '@/lib/api';
import { authClient } from '@/lib/auth-client';
import { scheduleExpiryReminders } from '@/lib/notifications';
import { space, usePalette } from '@/theme';

/** Four tabs, ordered by how often a driver needs them on a shift. */
export default function TabsLayout() {
  const c = usePalette();
  const [notDriver, setNotDriver] = useState(false);

  useEffect(() => {
    // Signed in, but is this email a Driver in a workspace? Also refresh expiry reminders.
    void (async () => {
      try {
        const [me, docs] = await Promise.all([getMe(), getDocuments().catch(() => null)]);
        await scheduleExpiryReminders(me, docs?.documents ?? null).catch(() => undefined);
      } catch (err) {
        if (err instanceof ApiError && err.status === 403) setNotDriver(true);
      }
    })();

    // Tapping a reminder opens the screen it points at.
    const sub = Notifications.addNotificationResponseReceivedListener((r) => {
      const url = r.notification.request.content.data?.url;
      if (typeof url === 'string') router.navigate(url as never);
    });
    return () => sub.remove();
  }, []);

  if (notDriver) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, justifyContent: 'center', padding: space.xl, gap: space.lg }}>
        <Icon ios="person.crop.circle.badge.exclamationmark" android="no_accounts" size={48} color={c.textMuted} />
        <T variant="title">No driver account</T>
        <T tone="muted">
          This email isn&apos;t set up as a Driver in any Muvx workspace. Ask your dispatcher to invite you as a Driver, then sign in again.
        </T>
        <Button variant="secondary" label="Use a different email" onPress={() => void authClient.signOut()} />
      </View>
    );
  }

  return (
    <NativeTabs labelVisibilityMode="labeled" backgroundColor={c.card} indicatorColor={c.accentSoft} tintColor={c.accent} labelStyle={{ selected: { color: c.accent } }}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Today</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'steeringwheel', selected: 'steeringwheel' }} md="home" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="trips">
        <NativeTabs.Trigger.Label>Trips</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'map', selected: 'map.fill' }} md="map" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="documents">
        <NativeTabs.Trigger.Label>Documents</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'doc.text', selected: 'doc.text.fill' }} md="description" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="expenses">
        <NativeTabs.Trigger.Label>Expenses</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'creditcard', selected: 'creditcard.fill' }} md="receipt_long" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="pay">
        <NativeTabs.Trigger.Label>Pay</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'banknote', selected: 'banknote.fill' }} md="payments" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="profile">
        <NativeTabs.Trigger.Label>Me</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'person.crop.circle', selected: 'person.crop.circle.fill' }} md="person" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
