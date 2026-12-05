import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import type { DriverDocument, Me } from './api';

/**
 * Local reminders on this phone: 30 days and 7 days before the CDL, medical
 * card or any uploaded document expires, at 9 am. No push server needed;
 * they are rebuilt from the latest data every time the app loads it.
 */
const PREFIX = 'expiry:';
const DAY = 86_400_000;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

export async function ensureChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('reminders', {
    name: 'Document reminders',
    importance: Notifications.AndroidImportance.DEFAULT,
    lightColor: '#d9622b',
  });
}

export async function notificationsAllowed() {
  const p = await Notifications.getPermissionsAsync();
  return p.granted;
}

export async function requestNotifications() {
  await ensureChannel();
  const p = await Notifications.requestPermissionsAsync();
  return p.granted;
}

type Expiring = { key: string; label: string; at: string | null };

export async function scheduleExpiryReminders(me: Me | null, docs: DriverDocument[] | null) {
  if (Platform.OS === 'web' || !(await notificationsAllowed())) return;
  const items: Expiring[] = [];
  if (me) {
    items.push({ key: 'cdl', label: 'Your CDL', at: me.driver.cdlExpiry });
    items.push({ key: 'medical', label: 'Your medical card', at: me.driver.medicalCertExpiry });
  }
  for (const d of docs ?? []) {
    if (d.status === 'rejected') continue;
    items.push({ key: `doc:${d.id}`, label: d.name, at: d.expiresAt });
  }

  // Start clean so a renewed document doesn't keep its old reminder.
  const existing = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    existing.filter((n) => n.identifier.startsWith(PREFIX)).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );

  await ensureChannel();
  const now = Date.now();
  for (const it of items) {
    if (!it.at) continue;
    const exp = new Date(it.at);
    for (const days of [30, 7]) {
      const when = new Date(exp.getTime() - days * DAY);
      when.setHours(9, 0, 0, 0);
      if (when.getTime() <= now) continue;
      await Notifications.scheduleNotificationAsync({
        identifier: `${PREFIX}${it.key}:${days}`,
        content: {
          title: `${it.label} expires in ${days} days`,
          body: 'Upload the renewed one in Muvx Driver so dispatch can keep you on loads.',
          data: { url: '/documents' },
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when, channelId: 'reminders' },
      });
    }
  }
}
