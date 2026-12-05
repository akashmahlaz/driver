import * as Location from 'expo-location';
import * as SecureStore from 'expo-secure-store';
import * as TaskManager from 'expo-task-manager';
import Storage from 'expo-sqlite/kv-store';
import { Platform } from 'react-native';

import { API_URL } from './config';
import { authClient } from './auth-client';
import { setSharing } from './api';

/**
 * Live location for dispatch. Runs as an OS background task, so it keeps
 * going when the driver switches to maps or locks the phone (Android shows a
 * "Sharing location" notification while it runs; iOS shows the blue pill).
 *
 * Every fix goes into a small on-device queue first and is sent oldest-first,
 * so a dead zone on the highway doesn't leave a hole in the truck's trail:
 * the fixes go up with their real time as soon as the phone is back online.
 *
 * The task runs without React and maybe while the phone is locked, when the
 * normal secure-store entry can't be read, so a copy of the session cookie
 * is kept with "after first unlock" access just for this.
 */
export const LOCATION_TASK = 'muvx-driver-location';
const BG_COOKIE_KEY = 'muvxdriver_bg_cookie';
const BG_TRIP_KEY = 'muvxdriver_bg_trip';
const QUEUE_KEY = 'loc.queue';
const LAST_SENT_KEY = 'loc.lastSentAt';
const LAST_FIX_KEY = 'loc.lastFixAt';
const PAUSED_KEY = 'loc.pausedByDriver';
const MAX_QUEUE = 720; // ~12 h at one fix a minute
const MAX_AGE = 24 * 3_600_000; // the server ignores older times

type Fix = {
  lat: number;
  lng: number;
  speedMps: number | null;
  heading: number | null;
  accuracyMeters: number | null;
  recordedAt: string;
};

const SECURE = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK };

function toFix(l: Location.LocationObject): Fix {
  return {
    lat: l.coords.latitude,
    lng: l.coords.longitude,
    speedMps: l.coords.speed != null && l.coords.speed >= 0 ? l.coords.speed : null,
    heading: l.coords.heading != null && l.coords.heading >= 0 ? l.coords.heading : null,
    accuracyMeters: l.coords.accuracy ?? null,
    recordedAt: new Date(l.timestamp).toISOString(),
  };
}

async function readQueue(): Promise<Fix[]> {
  try {
    return JSON.parse((await Storage.getItem(QUEUE_KEY)) ?? '[]') as Fix[];
  } catch {
    return [];
  }
}

async function writeQueue(q: Fix[]) {
  const cutoff = Date.now() - MAX_AGE;
  const kept = q.filter((f) => new Date(f.recordedAt).getTime() > cutoff).slice(-MAX_QUEUE);
  await Storage.setItem(QUEUE_KEY, JSON.stringify(kept));
}

let flushing = false;

/** Send queued fixes oldest-first. Stops at the first failure and keeps the rest for next time. */
export async function flushQueue(): Promise<{ sent: number; left: number }> {
  if (flushing) return { sent: 0, left: (await readQueue()).length };
  flushing = true;
  try {
    const [cookie, tripId] = await Promise.all([
      SecureStore.getItemAsync(BG_COOKIE_KEY, SECURE).catch(() => null),
      SecureStore.getItemAsync(BG_TRIP_KEY, SECURE).catch(() => null),
    ]);
    const queue = await readQueue();
    if (!cookie || queue.length === 0) return { sent: 0, left: queue.length };

    let sent = 0;
    for (const fix of queue) {
      let ok = false;
      try {
        const res = await fetch(`${API_URL}/api/driver/location`, {
          method: 'POST',
          credentials: 'omit',
          headers: { 'Content-Type': 'application/json', Cookie: cookie },
          body: JSON.stringify({ ...fix, tripId: tripId || null }),
        });
        // 4xx other than auth means the fix itself is bad: drop it instead of retrying forever.
        ok = res.ok || (res.status >= 400 && res.status < 500 && res.status !== 401 && res.status !== 403);
      } catch {
        ok = false;
      }
      if (!ok) break;
      sent++;
    }
    const left = queue.slice(sent);
    await writeQueue(left);
    if (sent > 0) await Storage.setItem(LAST_SENT_KEY, new Date().toISOString());
    return { sent, left: left.length };
  } finally {
    flushing = false;
  }
}

TaskManager.defineTask<{ locations: Location.LocationObject[] }>(LOCATION_TASK, async ({ data, error }) => {
  if (error || !data?.locations?.length) return;
  const fixes = data.locations.map(toFix);
  await writeQueue([...(await readQueue()), ...fixes]);
  await Storage.setItem(LAST_FIX_KEY, fixes[fixes.length - 1].recordedAt);
  await flushQueue();
});

export type SharingProblem = 'foreground_denied' | 'background_denied' | 'services_off' | null;

/**
 * Turn the phone's Location on if it's off. On Android this shows the
 * system "Turn on location" dialog; iOS has no such dialog, so the driver
 * is sent to Settings.
 */
export async function turnOnLocationServices(): Promise<boolean> {
  if (await Location.hasServicesEnabledAsync()) return true;
  if (Platform.OS === 'android') {
    try {
      await Location.enableNetworkProviderAsync();
    } catch {
      return false;
    }
    return Location.hasServicesEnabledAsync();
  }
  return false;
}

/** Ask for permission (foreground, then "Always"), then start the background task and tell the server. */
export async function startSharing(tripId: string | null): Promise<SharingProblem> {
  if (!(await turnOnLocationServices())) return 'services_off';
  const fg = await Location.requestForegroundPermissionsAsync();
  if (fg.status !== 'granted') return 'foreground_denied';
  const bg = await Location.requestBackgroundPermissionsAsync();
  if (bg.status !== 'granted') return 'background_denied';

  const cookie = await authClient.getCookie();
  await SecureStore.setItemAsync(BG_COOKIE_KEY, cookie, SECURE);
  await SecureStore.setItemAsync(BG_TRIP_KEY, tripId ?? '', SECURE);
  await Storage.removeItem(PAUSED_KEY);

  await setSharing(true).catch(() => undefined);
  if (!(await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK))) {
    await Location.startLocationUpdatesAsync(LOCATION_TASK, {
      accuracy: Location.LocationAccuracy.High,
      // A fix about every minute or 200 m: enough for dispatch, easy on the battery.
      timeInterval: 60_000,
      distanceInterval: 200,
      // Collect fixes and hand them over in small batches when the phone is idle.
      deferredUpdatesInterval: 60_000,
      pausesUpdatesAutomatically: false,
      activityType: Location.LocationActivityType.AutomotiveNavigation,
      showsBackgroundLocationIndicator: true,
      foregroundService: {
        notificationTitle: 'Sharing location with dispatch',
        notificationBody: 'Muvx shares where your truck is while you drive.',
        notificationColor: '#d9622b',
        killServiceOnDestroy: false,
      },
    });
  }
  // Send one fix right away so dispatch sees the truck immediately.
  const now = await Location.getCurrentPositionAsync({ accuracy: Location.LocationAccuracy.High }).catch(() => null);
  if (now) {
    await writeQueue([...(await readQueue()), toFix(now)]);
    await Storage.setItem(LAST_FIX_KEY, new Date(now.timestamp).toISOString());
    await flushQueue();
  }
  return null;
}

/** The driver switched sharing off. Remembered so the app doesn't turn it back on by itself. */
export async function stopSharing({ byDriver = true }: { byDriver?: boolean } = {}) {
  if (await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK).catch(() => false)) {
    await Location.stopLocationUpdatesAsync(LOCATION_TASK);
  }
  if (byDriver) await Storage.setItem(PAUSED_KEY, '1');
  await flushQueue().catch(() => undefined);
  await SecureStore.deleteItemAsync(BG_COOKIE_KEY).catch(() => undefined);
  await setSharing(false).catch(() => undefined);
}

/** True when the OS task is running (the server flag can say on while the phone was restarted). */
export function isSharingRunning() {
  if (Platform.OS === 'web') return Promise.resolve(false);
  return Location.hasStartedLocationUpdatesAsync(LOCATION_TASK).catch(() => false);
}

/**
 * On every app open: if the driver allowed location and didn't switch
 * sharing off themselves, make sure it's running. No prompts here; the
 * card asks when the driver taps.
 */
export async function resumeSharingIfAllowed(tripId: string | null): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  if ((await Storage.getItem(PAUSED_KEY)) === '1') return false;
  if (await isSharingRunning()) {
    await setSharingTrip(tripId);
    void flushQueue();
    return true;
  }
  const [services, fg, bg] = await Promise.all([
    Location.hasServicesEnabledAsync(),
    Location.getForegroundPermissionsAsync(),
    Location.getBackgroundPermissionsAsync(),
  ]);
  if (!services || fg.status !== 'granted' || bg.status !== 'granted') return false;
  return (await startSharing(tripId)) === null;
}

/** Keep the trip the pings belong to current when the driver starts a new one. */
export async function setSharingTrip(tripId: string | null) {
  await SecureStore.setItemAsync(BG_TRIP_KEY, tripId ?? '', SECURE).catch(() => undefined);
}

export type Health = {
  servicesOn: boolean;
  gps: boolean | null;
  permission: 'always' | 'while_using' | 'denied' | 'undetermined';
  canAskAgain: boolean;
  running: boolean;
  pausedByDriver: boolean;
  queued: number;
  lastFixAt: string | null;
  lastSentAt: string | null;
};

/** Everything the sharing card needs to say exactly what's wrong, read straight from the phone. */
export async function readHealth(): Promise<Health> {
  const [servicesOn, provider, fg, bg, running, paused, queue, lastFixAt, lastSentAt] = await Promise.all([
    Location.hasServicesEnabledAsync().catch(() => false),
    Location.getProviderStatusAsync().catch(() => null),
    Location.getForegroundPermissionsAsync(),
    Location.getBackgroundPermissionsAsync(),
    isSharingRunning(),
    Storage.getItem(PAUSED_KEY),
    readQueue(),
    Storage.getItem(LAST_FIX_KEY),
    Storage.getItem(LAST_SENT_KEY),
  ]);
  const permission =
    fg.status !== 'granted'
      ? fg.status === 'denied'
        ? 'denied'
        : 'undetermined'
      : bg.status === 'granted'
        ? 'always'
        : 'while_using';
  return {
    servicesOn,
    gps: Platform.OS === 'android' ? (provider?.gpsAvailable ?? null) : null,
    permission,
    canAskAgain: permission === 'while_using' ? bg.canAskAgain : fg.canAskAgain,
    running,
    pausedByDriver: paused === '1',
    queued: queue.length,
    lastFixAt,
    lastSentAt,
  };
}
